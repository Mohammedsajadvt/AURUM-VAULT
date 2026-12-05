import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model } from 'mongoose';
import type { CreateHobbyDto, UpdateHobbyDto } from './dto/finance.dto.js';
import {
  HobbyItem,
  type HobbyCategory,
  type HobbyItemDocument,
  type HobbyStatus,
} from './schemas/finance.schemas.js';

export interface HobbySearchResult {
  id: string;
  title: string;
  subtitle: string;
  category: HobbyCategory;
  imageUrl: string;
  summary: string;
  sourceUrl: string;
  googleSearchUrl: string;
  source: string;
}

@Injectable()
export class HobbyService {
  constructor(
    @InjectModel(HobbyItem.name)
    private readonly hobbyModel: Model<HobbyItemDocument>,
  ) {}

  listHobbies(
    userId: string,
    category?: HobbyCategory,
    status?: HobbyStatus,
  ) {
    const filter: Record<string, string> = { userId };
    if (category) filter.category = category;
    if (status) filter.status = status;
    return this.hobbyModel
      .find(filter)
      .sort({ date: -1, createdAt: -1 })
      .exec();
  }

  createHobby(userId: string, dto: CreateHobbyDto) {
    return this.hobbyModel.create({
      userId,
      title: dto.title.trim(),
      category: dto.category ?? 'MOVIE',
      status: dto.status ?? 'COMPLETED',
      imageUrl: dto.imageUrl?.trim() ?? '',
      subtitle: dto.subtitle?.trim() ?? '',
      date: dto.date?.trim() || new Date().toISOString().slice(0, 10),
      rating: dto.rating ?? 0,
      spentAmount: dto.spentAmount ?? 0,
      sourceUrl: dto.sourceUrl?.trim() ?? '',
      note: dto.note?.trim() ?? '',
    });
  }

  async updateHobby(userId: string, id: string, dto: UpdateHobbyDto) {
    const updateFields: Record<string, unknown> = {};
    if (dto.title !== undefined) updateFields.title = dto.title.trim();
    if (dto.category !== undefined) updateFields.category = dto.category;
    if (dto.status !== undefined) updateFields.status = dto.status;
    if (dto.imageUrl !== undefined) updateFields.imageUrl = dto.imageUrl.trim();
    if (dto.subtitle !== undefined) updateFields.subtitle = dto.subtitle.trim();
    if (dto.date !== undefined) updateFields.date = dto.date.trim();
    if (dto.rating !== undefined) updateFields.rating = dto.rating;
    if (dto.spentAmount !== undefined) updateFields.spentAmount = dto.spentAmount;
    if (dto.sourceUrl !== undefined) updateFields.sourceUrl = dto.sourceUrl.trim();
    if (dto.note !== undefined) updateFields.note = dto.note.trim();

    const updated = await this.hobbyModel
      .findOneAndUpdate(
        { _id: id, userId },
        { $set: updateFields },
        { new: true },
      )
      .exec();
    if (!updated) {
      throw new NotFoundException('Hobby item not found');
    }
    return updated;
  }

  async deleteHobby(userId: string, id: string) {
    const deleted = await this.hobbyModel
      .findOneAndDelete({ _id: id, userId })
      .exec();
    if (!deleted) {
      throw new NotFoundException('Hobby item not found');
    }
    return { deleted: true };
  }

  async searchInternet(
    rawQuery: string,
    category: HobbyCategory = 'MOVIE',
  ): Promise<HobbySearchResult[]> {
    const query = rawQuery.trim();
    if (!query) return [];

    const tasks: Array<Promise<HobbySearchResult[]>> = [];

    if (category === 'MOVIE') {
      tasks.push(this.searchImdb(query, 'MOVIE'));
      tasks.push(this.searchWikipedia(`${query} film`, 'MOVIE'));
    } else if (category === 'SERIES') {
      tasks.push(this.searchTvMaze(query));
      tasks.push(this.searchImdb(query, 'SERIES'));
    } else if (category === 'BOOK') {
      tasks.push(this.searchOpenLibrary(query));
      tasks.push(this.searchWikipedia(`${query} book`, 'BOOK'));
    } else if (category === 'TRAVEL') {
      tasks.push(this.searchWikipedia(query, 'TRAVEL'));
    } else {
      tasks.push(this.searchWikipedia(query, category));
    }

    const settled = await Promise.allSettled(tasks);
    const merged: HobbySearchResult[] = [];
    const seenTitles = new Set<string>();

    for (const res of settled) {
      if (res.status !== 'fulfilled') continue;
      for (const item of res.value) {
        const key = item.title.toLowerCase();
        if (seenTitles.has(key)) continue;
        seenTitles.add(key);
        merged.push(item);
      }
    }

    return merged.slice(0, 8);
  }

  private buildGoogleSearchUrl(title: string, category: HobbyCategory): string {
    const suffix =
      category === 'MOVIE'
        ? ' movie'
        : category === 'SERIES'
          ? ' series'
          : category === 'TRAVEL'
            ? ' travel'
            : category === 'BOOK'
              ? ' book'
              : '';
    return `https://www.google.com/search?q=${encodeURIComponent(`${title}${suffix}`)}`;
  }

  private async searchImdb(
    query: string,
    targetCategory: HobbyCategory,
  ): Promise<HobbySearchResult[]> {
    const slug = query
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '');
    if (!slug) return [];
    const firstChar = /^[a-z0-9]/.test(slug) ? slug[0] : 'x';
    const url = `https://v3.sg.media-imdb.com/suggestion/${firstChar}/${encodeURIComponent(slug)}.json`;

    const res = await fetch(url, {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(6000),
    });
    if (!res.ok) return [];
    const data = (await res.json()) as {
      d?: Array<{
        id?: string;
        l?: string;
        y?: number;
        q?: string;
        qid?: string;
        s?: string;
        i?: { imageUrl?: string };
      }>;
    };

    return (data.d ?? [])
      .filter((item) => Boolean(item.l))
      .filter((item) =>
        targetCategory === 'SERIES'
          ? item.qid === 'tvSeries' || item.qid === 'tvMiniSeries'
          : item.qid !== 'name',
      )
      .slice(0, 6)
      .map((item) => {
        const title = item.l ?? query;
        const subtitleParts = [
          item.y ? String(item.y) : '',
          item.q || '',
          item.s || '',
        ].filter(Boolean);
        return {
          id: `imdb-${item.id ?? title}`,
          title,
          subtitle: subtitleParts.join(' · '),
          category: targetCategory,
          imageUrl: item.i?.imageUrl ?? '',
          summary: item.s ? `Cast / Info: ${item.s}` : '',
          sourceUrl: item.id
            ? `https://www.imdb.com/title/${item.id}/`
            : this.buildGoogleSearchUrl(title, targetCategory),
          googleSearchUrl: this.buildGoogleSearchUrl(title, targetCategory),
          source: 'IMDb',
        };
      });
  }

  private async searchTvMaze(query: string): Promise<HobbySearchResult[]> {
    const url = `https://api.tvmaze.com/search/shows?q=${encodeURIComponent(query)}`;
    const res = await fetch(url, { signal: AbortSignal.timeout(6000) });
    if (!res.ok) return [];
    const data = (await res.json()) as Array<{
      show?: {
        id?: number;
        name?: string;
        premiered?: string;
        genres?: string[];
        summary?: string;
        url?: string;
        image?: { medium?: string; original?: string };
      };
    }>;

    return data
      .filter((entry) => Boolean(entry.show?.name))
      .slice(0, 5)
      .map((entry) => {
        const s = entry.show!;
        const title = s.name ?? query;
        const year = s.premiered ? s.premiered.slice(0, 4) : '';
        const genres = (s.genres ?? []).slice(0, 2).join(', ');
        const cleanSummary = (s.summary ?? '')
          .replace(/<[^>]+>/g, '')
          .trim()
          .slice(0, 160);
        return {
          id: `tvmaze-${s.id ?? title}`,
          title,
          subtitle: [year, genres].filter(Boolean).join(' · '),
          category: 'SERIES' as HobbyCategory,
          imageUrl: s.image?.original || s.image?.medium || '',
          summary: cleanSummary,
          sourceUrl: s.url || this.buildGoogleSearchUrl(title, 'SERIES'),
          googleSearchUrl: this.buildGoogleSearchUrl(title, 'SERIES'),
          source: 'TVMaze',
        };
      });
  }

  private async searchOpenLibrary(query: string): Promise<HobbySearchResult[]> {
    const url = `https://openlibrary.org/search.json?q=${encodeURIComponent(query)}&limit=6`;
    const res = await fetch(url, { signal: AbortSignal.timeout(6000) });
    if (!res.ok) return [];
    const data = (await res.json()) as {
      docs?: Array<{
        key?: string;
        title?: string;
        author_name?: string[];
        first_publish_year?: number;
        cover_i?: number;
      }>;
    };

    return (data.docs ?? [])
      .filter((b) => Boolean(b.title))
      .slice(0, 6)
      .map((b) => {
        const title = b.title ?? query;
        const author = b.author_name?.[0] ?? '';
        const year = b.first_publish_year ? String(b.first_publish_year) : '';
        return {
          id: `ol-${b.key ?? title}`,
          title,
          subtitle: [year, author].filter(Boolean).join(' · '),
          category: 'BOOK' as HobbyCategory,
          imageUrl: b.cover_i
            ? `https://covers.openlibrary.org/b/id/${b.cover_i}-L.jpg`
            : '',
          summary: author ? `Book by ${author}` : '',
          sourceUrl: b.key
            ? `https://openlibrary.org${b.key}`
            : this.buildGoogleSearchUrl(title, 'BOOK'),
          googleSearchUrl: this.buildGoogleSearchUrl(title, 'BOOK'),
          source: 'OpenLibrary',
        };
      });
  }

  private async searchWikipedia(
    query: string,
    category: HobbyCategory,
  ): Promise<HobbySearchResult[]> {
    const url = `https://en.wikipedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(query)}&gsrlimit=6&prop=pageimages|extracts&piprop=thumbnail&pilicense=any&pithumbsize=600&exintro=1&explaintext=1&exsentences=2&format=json`;
    const res = await fetch(url, {
      headers: { 'User-Agent': 'AurumVault/1.0' },
      signal: AbortSignal.timeout(6000),
    });
    if (!res.ok) return [];
    const data = (await res.json()) as {
      query?: {
        pages?: Record<
          string,
          {
            pageid?: number;
            index?: number;
            title?: string;
            extract?: string;
            thumbnail?: { source?: string };
          }
        >;
      };
    };

    const pages = Object.values(data.query?.pages ?? {}).sort(
      (a, b) => (a.index ?? 99) - (b.index ?? 99),
    );

    return pages
      .filter((p) => Boolean(p.title))
      .map((p) => {
        const title = p.title ?? query;
        return {
          id: `wiki-${p.pageid ?? title}`,
          title,
          subtitle: p.extract?.split('.')[0]?.slice(0, 80) ?? '',
          category,
          imageUrl: p.thumbnail?.source ?? '',
          summary: (p.extract ?? '').slice(0, 180),
          sourceUrl: `https://en.wikipedia.org/wiki/${encodeURIComponent(title.replace(/ /g, '_'))}`,
          googleSearchUrl: this.buildGoogleSearchUrl(title, category),
          source: 'Wikipedia',
        };
      });
  }
}
