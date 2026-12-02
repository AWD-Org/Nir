import { MenuEditor } from "@/components/admin/menu-editor";
import { fakeDraft, fakeTenant } from "@/lib/dev/fakes";

export default function Page() {
  return <MenuEditor tenant={fakeTenant()} initial={fakeDraft()} readOnly={false} />;
}
