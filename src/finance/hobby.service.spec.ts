import { afterEach, describe, expect, it, vi } from 'vitest';
import { HobbyService } from './hobby.service.js';

describe('HobbyService', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('creates and lists hobby items scoped by userId', async () => {
    const createMock = vi.fn().mockResolvedValue({
      _id: 'h-1',
      userId: 'user-1',
      title: 'Interstellar',
      category: 'MOVIE',
      status: 'COMPLETED',
      imageUrl: 'https://example.com/poster.jpg',
    });
    const findMock = vi.fn().mockReturnValue({
      sort: vi.fn().mockReturnValue({
        exec: vi.fn().mockResolvedValue([
          { _id: 'h-1', title: 'Interstellar', category: 'MOVIE' },
        ]),
      }),
    });

    const service = new HobbyService({
      create: createMock,
      find: findMock,
    } as never);

    await service.createHobby('user-1', {
      title: 'Interstellar',
      category: 'MOVIE',
      imageUrl: 'https://example.com/poster.jpg',
      rating: 5,
    });
    expect(createMock).toHaveBeenCalledTimes(1);

    const items = await service.listHobbies('user-1', 'MOVIE');
    expect(findMock).toHaveBeenCalledWith({ userId: 'user-1', category: 'MOVIE' });
    expect(items).toHaveLength(1);
  });

  it('merges live internet search results with images and googleSearchUrl', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(
      async (input: string | URL | Request) => {
        const url = String(input);
        if (url.includes('media-imdb.com')) {
          return {
            ok: true,
            json: async () => ({
              d: [
                {
                  id: 'tt0816692',
                  l: 'Interstellar',
                  y: 2014,
                  q: 'feature',
                  qid: 'movie',
                  s: 'Matthew McConaughey',
                  i: { imageUrl: 'https://m.media-amazon.com/interstellar.jpg' },
                },
              ],
            }),
          } as Response;
        }
        return {
          ok: true,
          json: async () => ({
            query: {
              pages: {
                1: {
                  pageid: 1,
                  index: 1,
                  title: 'Interstellar (film)',
                  extract: '2014 sci-fi film directed by Christopher Nolan.',
                  thumbnail: { source: 'https://upload.wikimedia.org/poster.jpg' },
                },
              },
            },
          }),
        } as Response;
      },
    );

    const service = new HobbyService({} as never);
    const results = await service.searchInternet('Interstellar', 'MOVIE');

    expect(fetchSpy).toHaveBeenCalled();
    expect(results.length).toBeGreaterThanOrEqual(1);
    expect(results[0].imageUrl).toContain('http');
    expect(results[0].googleSearchUrl).toContain('google.com/search');
  });
});
