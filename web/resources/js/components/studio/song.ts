export type SongStatus =
    | 'nou'
    | 'pregatire'
    | 'versuri'
    | 'analiza'
    | 'gata'
    | 'eroare';

export type SongIdentity = {
    title: string;
    artist: string;
};

export type StudioBatch = {
    number: number;
    total: number;
    rendered: number;
    pending: number;
};

export function clockTime(seconds: number): string {
    const whole = Math.floor(seconds);
    return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
}
