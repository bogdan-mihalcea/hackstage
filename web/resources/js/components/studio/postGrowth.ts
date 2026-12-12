import { count, useLocalTime } from './charts/format';

export const metricLabels = {
    views: 'Vizualizări',
    likes: 'Aprecieri',
    comments: 'Comentarii',
    shares: 'Distribuiri',
};

export type GrowthMetric = keyof typeof metricLabels;
export type Measurement = { at: string } & Record<GrowthMetric, number | null>;

export type TrackedPost = {
    code: string;
    post_url: string;
    post_title: string | null;
    status: string;
    measurements: number;
    first: Measurement;
    latest: Measurement;
    points: Measurement[];
};

export const metricCount = (value: number | null) =>
    value === null ? '—' : count(value);

export function measurementChange(post: TrackedPost, metric: GrowthMetric) {
    const first = post.first[metric];
    const latest = post.latest[metric];
    if (post.measurements < 2 || first === null || latest === null) return null;

    const delta = latest - first;

    return delta === 0
        ? 'fără schimbare'
        : `${delta > 0 ? '+' : ''}${count(delta)} ${metricLabels[metric].toLowerCase()}`;
}

export const spansLocalDays = (first: string, last: string) =>
    new Date(first).toDateString() !== new Date(last).toDateString();

const days = new Intl.DateTimeFormat('ro-RO', {
    day: 'numeric',
    month: 'short',
});

export function useMeasurementTime() {
    const localTime = useLocalTime();

    return (at: string, includeDay = false) => {
        const time = localTime(at);
        return includeDay && time !== '—'
            ? `${days.format(new Date(at))} · ${time}`
            : time;
    };
}
