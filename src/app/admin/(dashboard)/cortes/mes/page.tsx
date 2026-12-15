import EstadoMensualClient from "./EstadoMensualClient";

export const dynamic = "force-dynamic";

// El candado es el mismo del corte semanal (prefijo /admin/cortes en
// RUTAS_RESTRINGIDAS de src/lib/admin/usuarios.ts).
export default function EstadoMensualPage({ searchParams }: { searchParams: { mes?: string } }) {
  return <EstadoMensualClient mesInicial={typeof searchParams.mes === "string" ? searchParams.mes : ""} />;
}
