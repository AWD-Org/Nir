import { PageEditor } from "@/components/admin/page-editor";
import { fakeDraft, fakeTenant } from "@/lib/dev/fakes";

// Negocio con el horario escrito a mano y sin horario por día ni Wi-Fi.
export default function Page() {
  const t = fakeTenant();
  return (
    <PageEditor
      initial={{ ...t, profile: { ...t.profile, hours: "Viernes a Domingo, 7:00 pm - 1:00 am", schedule: null, logoImageId: "img_prueba_logo1", logoAspect: 2, coverImageId: "img_prueba_cover" }, wifi: { enabled: false, ssid: "", password: "" } }}
      draft={fakeDraft()}
      readOnly={false}
      hasCards={false}
    />
  );
}
