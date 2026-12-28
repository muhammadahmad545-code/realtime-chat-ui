import { Volume2 } from 'lucide-react';
import { choiceOf, useChoice } from '../../lib/choices';
import { canVibrate, tryRingtone, trySent, trySound } from '../../lib/sound';
import { RINGTONES, SOUNDS } from '../../lib/sounds';
import Choices from '../Choices';
import SoundSelect from '../SoundSelect';
import { ChoiceSlider, ChoiceSwitch, Section, SwitchRow } from './Parts';

const speaker = () => (
  <Volume2 size={17} aria-hidden="true" className="text-soft" />
);
const tryUsual = () => trySound(choiceOf('tune'));

/** What you hear, and how loud. Every sound plays when it is pressed. */
export default function Sounds() {
  const [on, setOn] = useChoice('sound');
  const [tune, setTune] = useChoice('tune');
  const [mention, setMention] = useChoice('mentionTune');
  const [sends, setSends] = useChoice('sendSound');
  const [ringtone, setRingtone] = useChoice('ringtone');
  return (
    <Section
      title="Sounds"
      text="On this device, while Realtime Chat is open. Press a sound to hear it."
    >
      <SwitchRow
        title="Play a sound for new messages"
        text="Not for the chat you are reading, and not for chats you muted."
        on={on}
        onChange={(next) => {
          setOn(next);
          if (next) tryUsual();
        }}
      />
      {on && (
        <>
          <Choices
            legend="Sound for new messages"
            name="tune"
            names={SOUNDS}
            chosen={tune}
            sample={speaker}
            onChoose={setTune}
            onPress={trySound}
          />
          <SoundSelect
            label="When someone writes @your name or answers you"
            names={{ same: 'The same sound', ...SOUNDS }}
            chosen={mention}
            onChoose={setMention}
            onHear={(name) => (name === 'same' ? tryUsual() : trySound(name))}
          />
        </>
      )}
      <SwitchRow
        title="Play a sound when I send a message"
        on={sends}
        onChange={(next) => {
          setSends(next);
          if (next) trySent();
        }}
      />
      {canVibrate() && (
        <ChoiceSwitch name="vibrate" title="Vibrate for new messages" />
      )}
      <Choices
        legend="Ringtone for calls"
        name="ringtone"
        names={RINGTONES}
        chosen={ringtone}
        sample={speaker}
        onChoose={setRingtone}
        onPress={tryRingtone}
      />
      <ChoiceSlider
        name="volume"
        title="How loud"
        least={10}
        most={100}
        onDone={tryUsual}
      />
    </Section>
  );
}
