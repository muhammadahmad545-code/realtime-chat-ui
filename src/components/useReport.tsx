import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSite } from '../lib/site';
import ReportForm from './ReportForm';

interface Reported {
  kind: 'person' | 'group';
  /** The username, or the address of the group. */
  id: string;
  name: string;
}

/**
 * Tells the owner of the website about a person or a group. The owner gets to the owner
 * tools instead. Put `dialog` outside of any other window.
 */
export function useReport() {
  const { data: site } = useSite();
  const navigate = useNavigate();
  const [about, setAbout] = useState<Reported | null>(null);
  const isOwner = !!site?.owner;
  return {
    /** False when nobody would read the report. */
    possible: !!site?.takesReports,
    isOwner,
    textFor: (name: string) =>
      isOwner ? 'Open in owner tools' : `Report ${name}`,
    start: (next: Reported) => {
      if (!isOwner) return setAbout(next);
      // Several can have the same name, so it looks for the username or address.
      const { kind, id } = next;
      navigate(
        `/owner?part=${kind === 'person' ? 'people' : 'groups'}&q=${encodeURIComponent(id)}`,
      );
    },
    dialog: about && (
      <ReportForm
        title={`Report ${about.name}?`}
        text={`The owner of this website will see your name and what you write. ${about.kind === 'person' ? about.name : 'The group'} is not told about the report.`}
        question="What is wrong?"
        path={`/${about.kind === 'person' ? 'users' : 'rooms'}/${encodeURIComponent(about.id)}/report`}
        sent="Your report was sent to the owner of this website"
        onClose={() => setAbout(null)}
      />
    ),
  };
}
