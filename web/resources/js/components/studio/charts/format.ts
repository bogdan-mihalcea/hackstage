import { onMounted, ref } from 'vue';

const numbers = new Intl.NumberFormat('ro-RO');
const decimals = new Intl.NumberFormat('ro-RO', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
});
const times = new Intl.DateTimeFormat('ro-RO', {
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
});

export const count = (value: number) => numbers.format(value);
export const seconds = (value: number) => `${decimals.format(value)} s`;

export function useLocalTime() {
    const mounted = ref(false);
    onMounted(() => {
        mounted.value = true;
    });

    return (value: string | Date) =>
        mounted.value ? times.format(new Date(value)) : '—';
}
