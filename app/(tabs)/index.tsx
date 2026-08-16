import { CollectionScreen } from '@/features/CollectionScreen';
import { useExitConfirmation } from '@/lib/system/exit';

export default function HymnsTab() {
  // The first tab is the last screen back can leave from, so the confirmation
  // belongs here rather than on every tab.
  useExitConfirmation();

  return <CollectionScreen collectionId="aog-hymnal" title="Hymns" brand />;
}
