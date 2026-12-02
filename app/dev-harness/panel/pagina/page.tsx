import { PageEditor } from "@/components/admin/page-editor";
import { fakeDraft, fakeTenant } from "@/lib/dev/fakes";

export default function Page() {
  return <PageEditor initial={fakeTenant()} draft={fakeDraft()} readOnly={false} hasCards={false} />;
}
