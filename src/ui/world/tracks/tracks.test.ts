import { describe, expect, it } from 'vitest';
import { SkiTracks } from './tracks';

describe('SkiTracks standalone trail carver', () => {
  it('connects consecutive grounded positions into continuous track segments', () => {
    const tracks = new SkiTracks();
    tracks.record('self', 100, 70, true);
    expect(tracks.segments).toHaveLength(0);

    tracks.record('self', 101, 72.6, true);
    tracks.record('self', 103, 75.2, true);
    expect(tracks.segments).toHaveLength(2);
    expect(tracks.segments[0]).toMatchObject({ x0: 100, y0: 86, x1: 101, y1: 88.6 });
    expect(tracks.segments[1]).toMatchObject({ x0: 101, y0: 88.6, x1: 103, y1: 91.2 });
  });

  it('leaves a gap while airborne and resumes carving upon landing', () => {
    const tracks = new SkiTracks();
    tracks.record('self', 100, 70, true);
    tracks.record('self', 100, 72.6, true);
    expect(tracks.segments).toHaveLength(1);

    tracks.record('self', 100, 78, false);
    tracks.record('self', 100, 84, false);
    expect(tracks.segments).toHaveLength(1);

    tracks.record('self', 100, 90, true);
    tracks.record('self', 100, 92.6, true);
    expect(tracks.segments).toHaveLength(2);
    expect(tracks.segments[1]).toMatchObject({ x0: 100, y0: 106, x1: 100, y1: 108.6 });
  });
});
