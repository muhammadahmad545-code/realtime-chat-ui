import { Flag } from 'lucide-react';
import { reportsText, useSite } from '../lib/site';
import NewsLink from './NewsLink';

/** For the owner of the website, when somebody was reported. */
export default function ReportsWaiting() {
  const { data: site } = useSite();
  if (!site?.owner || !site.open) return null;
  return (
    <NewsLink Icon={Flag} to="/owner">
      {reportsText(site.open)}
    </NewsLink>
  );
}
