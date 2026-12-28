const CHANGE = 'You can allow it next to the web address at the top.';

/** Opens the microphone or camera, and says in simple words why that did not work. */
export async function openMedia(
  wanted: MediaStreamConstraints,
): Promise<MediaStream> {
  const what = wanted.audio ? 'microphone' : 'camera';
  if (!navigator.mediaDevices) {
    throw new Error(`This browser cannot use the ${what} here.`);
  }
  try {
    return await navigator.mediaDevices.getUserMedia(wanted);
  } catch (error) {
    const { name } = error as Error;
    throw new Error(
      name === 'NotAllowedError'
        ? `Your browser does not allow this site to use the ${what}. ${CHANGE}`
        : name === 'NotReadableError'
          ? `Another program is using your ${what}.`
          : `No ${what} was found.`,
    );
  }
}

/** Phones cannot do this. */
export const canShareScreen = () => !!navigator.mediaDevices?.getDisplayMedia;

export async function countCameras(): Promise<number> {
  const all = await navigator.mediaDevices.enumerateDevices();
  return all.filter(({ kind }) => kind === 'videoinput').length;
}
