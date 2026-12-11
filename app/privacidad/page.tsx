import type { Metadata } from "next";
import { LegalPage } from "@/components/legal/legal-page";
import { TERMS_VERSION } from "@/lib/domain/constants";

export const metadata: Metadata = { title: "Aviso de privacidad", alternates: { canonical: "/privacidad" } };

export default function Page() {
  return (
    <LegalPage title="Aviso de privacidad" updated={TERMS_VERSION}>
      <p>
        AMOXTLI® (en adelante, &ldquo;AMOXTLI&rdquo;), con correo de contacto hello@amoxtli.tech, es responsable del tratamiento de los datos personales que se recaban a través de Nir® (nir.amoxtli.tech), conforme a la Ley Federal de Protección de Datos Personales en Posesión de los Particulares.
      </p>
      <h2>Datos que tratamos de los dueños de negocio</h2>
      <ul>
        <li>Nombre, correo electrónico y proveedor de acceso (correo y contraseña o cuenta de Google).</li>
        <li>Datos del negocio que el dueño captura: nombre, dirección, teléfono, horario, redes, carta y fotos.</li>
        <li>Registro de pagos (concepto, monto, fecha, método y referencia).</li>
      </ul>
      <h2 id="comensales">Datos de los comensales</h2>
      <p>
        Abrir la página de un negocio no requiere registro. En ese caso Nir® no recaba nombre, teléfono, correo ni la dirección IP completa, y no usa cookies de rastreo. Solo se guardan contadores agregados: número de visitas por día, hora y mesa, el medio de llegada (NFC, QR o enlace) y los botones que se tocan. Para estimar cuántas personas distintas la abren al día, la página guarda en el propio celular una marca con la fecha de la última visita a ese negocio; no se envía ningún identificador. La dirección IP se usa solo un momento para frenar abusos y no se guarda.
      </p>
      <h2>Tarjeta de la casa (comensales que crean una cuenta)</h2>
      <p>
        Algunos negocios ofrecen una tarjeta de sellos. Si decides usarla, AMOXTLI® es responsable de los datos de tu cuenta, que sirve en cualquier negocio de Nir® con tarjeta de la casa. Tratamos:
      </p>
      <ul>
        <li>Tu nombre (el que nos das o el de tu cuenta de Google) y tu correo electrónico.</li>
        <li>Por cada negocio: tus sellos, visitas registradas, premios ganados y canjeados, y la fecha y hora de cada uno.</li>
      </ul>
      <p>No pedimos datos sensibles, tu teléfono ni tu fecha de nacimiento completa.</p>
      <p>Los usamos para:</p>
      <ul>
        <li>Llevar tu tarjeta, registrar tus visitas y tus premios, y evitar abusos (un sello por visita, códigos que vencen).</li>
        <li>Mostrar al negocio estadísticas de sus clientes frecuentes.</li>
      </ul>
      <p>
        <strong>Qué ve el negocio:</strong> solo tu nombre con la inicial del apellido, tus sellos, visitas y premios en ese negocio. No ve tu correo ni tus tarjetas en otros negocios.
      </p>
      <p>
        No te mandamos publicidad. Si en el futuro ofrecemos promociones por correo, te pediremos tu consentimiento aparte y podrás retirarlo cuando quieras.
      </p>
      <p>
        Conservamos tus datos mientras tengas tu cuenta. Puedes borrarla tú mismo en <a href="/tarjeta/cuenta" className="underline underline-offset-2">Mi cuenta de tarjetas</a>: se borran tu cuenta, tus tarjetas y tus premios sin canjear en todos los negocios. Las estadísticas que ya vio el negocio quedan solo como números, sin tu nombre.
      </p>
      <h2>Para qué usamos los datos de los dueños de negocio</h2>
      <ul>
        <li>Crear y administrar la cuenta y la página del negocio.</li>
        <li>Producir, entregar y dar soporte a las tarjetas NFC.</li>
        <li>Registrar pagos y enviar recordatorios de cobro.</li>
        <li>Mostrar estadísticas de uso al dueño del negocio.</li>
      </ul>
      <h2>Con quién se comparten</h2>
      <p>
        Los datos se almacenan con proveedores de infraestructura (Google Firebase y Vercel) que actúan como encargados; si entras con Google, Google nos confirma tu nombre y correo. A cada negocio solo le mostramos lo descrito arriba. No vendemos ni compartimos datos personales con terceros para fines comerciales.
      </p>
      <h2>Derechos ARCO</h2>
      <p>
        Puedes solicitar el acceso, rectificación, cancelación u oposición al tratamiento de tus datos, o revocar tu consentimiento, escribiendo a hello@amoxtli.tech con tu nombre, el correo de tu cuenta y la descripción de tu solicitud. Respondemos en un plazo máximo de 20 días hábiles. Si tienes tarjeta de la casa, también puedes borrar tu cuenta directamente desde Mi cuenta de tarjetas.
      </p>
      <h2>Cambios a este aviso</h2>
      <p>Publicaremos cualquier cambio en esta página, con su nueva versión.</p>
    </LegalPage>
  );
}
