import type { Metadata } from "next";
import { LegalPage } from "@/components/legal/legal-page";
import { TERMS_VERSION } from "@/lib/domain/constants";
import { CLUB } from "@/lib/domain/club";

export const metadata: Metadata = { title: "Términos de servicio", alternates: { canonical: "/terminos" } };

export default function Page() {
  return (
    <LegalPage title="Términos de servicio" updated={TERMS_VERSION}>
      <p>Estos términos regulan el uso de Nir®, servicio de AMOXTLI® para restaurantes, bares y cafeterías. Al crear una cuenta, el dueño del negocio los acepta. Quien usa la tarjeta de la casa de un negocio acepta la sección «Tarjeta de la casa».</p>
      <h2>El servicio</h2>
      <ul>
        <li>Una página del negocio en nir.amoxtli.tech con carta, enlace de reseñas, redes y Wi-Fi.</li>
        <li>Una app de administración para editar esa página.</li>
        <li>Tarjetas NFC con QR por mesa, programadas, impresas e instaladas por AMOXTLI®.</li>
      </ul>
      <h2>Cuentas</h2>
      <ul>
        <li>Cada cuenta corresponde a un solo negocio con una sola carta. Un dueño con varios negocios necesita una cuenta por negocio.</li>
        <li>Toda cuenta empieza en vista previa. La página se publica cuando AMOXTLI® la activa, después del pago del alta.</li>
        <li>El dueño es responsable de la información de su carta, incluidos precios y descripciones.</li>
      </ul>
      <h2>Tarjetas</h2>
      <ul>
        <li>Las tarjetas se graban una sola vez con la dirección del negocio y pertenecen a ese negocio.</li>
        <li>El alta incluye un número limitado de tarjetas; las adicionales y las reposiciones se cobran aparte.</li>
      </ul>
      <h2>Pagos</h2>
      <ul>
        <li>El alta se paga en la primera visita. La mensualidad empieza el día de entrega de las tarjetas y el primer cobro es un mes después; la anualidad, si se elige, se paga en la primera visita.</li>
        <li>Los pagos se hacen por transferencia o liga de pago.</li>
        <li>Si un pago no se cubre, la cuenta pasa a gracia por 7 días y después se suspende: la página deja de mostrarse y el admin queda en solo lectura. La información no se borra al suspender y se reactiva al registrar el pago. Tras 90 días suspendida, la cuenta se cancela.</li>
      </ul>
      <h2 id="tarjeta">Tarjeta de la casa</h2>
      <p>Función opcional de clientes frecuentes, incluida en el plan {CLUB.planName}. AMOXTLI® la enciende o la apaga por negocio.</p>
      <h3 className="mt-4 font-semibold">Para el negocio</h3>
      <ul>
        <li>El negocio decide el número de sellos y el premio, y es el único responsable de entregarlo tal como lo publica. Puede cambiar o terminar la tarjeta en cualquier momento; los premios ya ganados y sin canjear deben respetarse.</li>
        <li>El negocio debe cumplir la ley aplicable a sus premios. En particular, no debe entregar bebidas alcohólicas a menores de edad: verificar la edad al canjear es responsabilidad del negocio.</li>
        <li>El enlace del escáner y el PIN del día son del equipo del negocio. Si se filtran, el negocio puede cambiarlos desde su panel. Los sellos registrados con ellos se tienen por válidos.</li>
        <li>AMOXTLI® es responsable de los datos personales de los comensales. El negocio solo ve el nombre con la inicial del apellido, las visitas y los premios de sus clientes, y no debe intentar identificarlos ni usar esa información para otro fin.</li>
        <li>Si la función se apaga o la cuenta se suspende, la tarjeta deja de mostrarse; los sellos se conservan por si se vuelve a encender.</li>
      </ul>
      <h3 className="mt-4 font-semibold">Para los comensales</h3>
      <ul>
        <li>La tarjeta es gratuita. Se registra un sello por visita, con un máximo de uno cada 12 horas, y solo cuando el equipo del negocio lo confirma con su escáner o su PIN.</li>
        <li>Los premios los da cada negocio, no AMOXTLI®. Los sellos y premios no tienen valor en dinero, no se pueden cambiar por efectivo ni pasar a otra persona y solo sirven en el negocio donde se ganaron.</li>
        <li>Si el negocio deja de usar Nir® o termina su tarjeta, los sellos sin completar pueden perderse.</li>
        <li>Podemos cancelar tarjetas usadas con trampa (por ejemplo, cuentas duplicadas para juntar sellos).</li>
        <li>Puedes borrar tu cuenta cuando quieras desde Mi cuenta de tarjetas.</li>
      </ul>
      <h2>Reseñas</h2>
      <p>El botón de reseña se muestra igual a todos los comensales. Nir® no filtra ni pide reseñas solo a clientes satisfechos.</p>
      <h2>Contacto</h2>
      <p>Para dudas sobre estos términos escribe a hello@amoxtli.tech.</p>
    </LegalPage>
  );
}
