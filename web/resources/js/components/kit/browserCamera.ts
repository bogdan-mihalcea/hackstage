export type CameraLyric = {
    id: string | number;
    start: number;
    end: number;
    text: string;
    words?: [string, number][];
};

const mp4Types = ['video/mp4;codecs=avc1', 'video/mp4'];

export function browserCameraMimeType() {
    if (typeof MediaRecorder === 'undefined') return undefined;
    return mp4Types.find((type) => MediaRecorder.isTypeSupported?.(type));
}

export function browserCameraSupported(): boolean {
    return (
        typeof window !== 'undefined' &&
        window.isSecureContext &&
        typeof navigator.mediaDevices?.getUserMedia === 'function' &&
        typeof HTMLDialogElement !== 'undefined' &&
        typeof HTMLDialogElement.prototype.showModal === 'function' &&
        browserCameraMimeType() !== undefined
    );
}
