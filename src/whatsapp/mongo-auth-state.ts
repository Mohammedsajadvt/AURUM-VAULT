import {
  BufferJSON,
  initAuthCreds,
  proto,
  type AuthenticationCreds,
  type AuthenticationState,
  type SignalDataSet,
  type SignalDataTypeMap,
} from '@whiskeysockets/baileys';
import type { Model } from 'mongoose';
import type { WhatsAppAuthItemDocument } from './schemas/whatsapp.schemas.js';

const CREDS_KEY = 'creds';

function makeItemKey(type: string, id: string): string {
  return `${type}:${id}`;
}

function serializeValue(value: unknown): string {
  return JSON.stringify(value, BufferJSON.replacer);
}

function deserializeValue<T = unknown>(raw: string): T {
  return JSON.parse(raw, BufferJSON.reviver) as T;
}

/**
 * MongoDB-backed Baileys AuthenticationState scoped per Aurum Vault userId.
 * Allows multiple independent users to link their own WhatsApp accounts and
 * survive container restarts without local disk persistence.
 */
export async function useMongoAuthState(
  userId: string,
  authItemModel: Model<WhatsAppAuthItemDocument>,
): Promise<{
  state: AuthenticationState;
  saveCreds: () => Promise<void>;
  clearAll: () => Promise<void>;
}> {
  let writeChain = Promise.resolve();
  const enqueueWrite = <T>(work: () => Promise<T>): Promise<T> => {
    const next = writeChain.then(work, work);
    writeChain = next.then(
      () => undefined,
      () => undefined,
    );
    return next;
  };

  const credsDoc = await authItemModel
    .findOne({ userId, key: CREDS_KEY })
    .lean()
    .exec();

  const creds: AuthenticationCreds = credsDoc?.value
    ? deserializeValue<AuthenticationCreds>(credsDoc.value)
    : initAuthCreds();

  const saveCreds = () =>
    enqueueWrite(async () => {
      await authItemModel
        .findOneAndUpdate(
          { userId, key: CREDS_KEY },
          { $set: { userId, key: CREDS_KEY, value: serializeValue(creds) } },
          { upsert: true },
        )
        .exec();
    });

  const clearAll = () =>
    enqueueWrite(async () => {
      await authItemModel.deleteMany({ userId }).exec();
    });

  return {
    state: {
      creds,
      keys: {
        get: async <T extends keyof SignalDataTypeMap>(
          type: T,
          ids: string[],
        ) => {
          const data: { [id: string]: SignalDataTypeMap[T] } = {};
          if (ids.length === 0) return data;

          const dbKeys = ids.map((id) => makeItemKey(type, id));
          const docs = await authItemModel
            .find({ userId, key: { $in: dbKeys } })
            .lean()
            .exec();

          const byKey = new Map<string, string>();
          for (const doc of docs) {
            byKey.set(doc.key, doc.value);
          }

          for (const id of ids) {
            const raw = byKey.get(makeItemKey(type, id));
            if (!raw) continue;
            let value = deserializeValue<SignalDataTypeMap[T]>(raw);
            if (type === 'app-state-sync-key' && value) {
              value = proto.Message.AppStateSyncKeyData.fromObject(
                value as Record<string, unknown>,
              ) as unknown as SignalDataTypeMap[T];
            }
            if (value !== null && value !== undefined) {
              data[id] = value;
            }
          }
          return data;
        },

        set: async (data: SignalDataSet) => {
          await enqueueWrite(async () => {
            const ops: Array<
              | {
                  updateOne: {
                    filter: { userId: string; key: string };
                    update: { $set: { userId: string; key: string; value: string } };
                    upsert: true;
                  };
                }
              | {
                  deleteOne: {
                    filter: { userId: string; key: string };
                  };
                }
            > = [];

            for (const category of Object.keys(data) as Array<
              keyof SignalDataTypeMap
            >) {
              const bucket = data[category];
              if (!bucket) continue;
              for (const id of Object.keys(bucket)) {
                const value = bucket[id];
                const dbKey = makeItemKey(category, id);
                if (value) {
                  ops.push({
                    updateOne: {
                      filter: { userId, key: dbKey },
                      update: {
                        $set: {
                          userId,
                          key: dbKey,
                          value: serializeValue(value),
                        },
                      },
                      upsert: true,
                    },
                  });
                } else {
                  ops.push({
                    deleteOne: {
                      filter: { userId, key: dbKey },
                    },
                  });
                }
              }
            }

            if (ops.length > 0) {
              await authItemModel.bulkWrite(ops, { ordered: false });
            }
          });
        },

        clear: async () => {
          await enqueueWrite(async () => {
            await authItemModel
              .deleteMany({ userId, key: { $ne: CREDS_KEY } })
              .exec();
          });
        },
      },
    },
    saveCreds,
    clearAll,
  };
}
