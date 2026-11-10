import Link from "next/link";

export default function AuthFooter() {
  return (
    <footer className="mt-auto border-t border-gray-200 bg-white text-xs text-gray-600">
      <div className="mx-auto flex max-w-7xl flex-col gap-3 px-5 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-8">
        <div className="flex flex-col gap-1 sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-3">
          <span className="font-semibold text-gray-800">Supermercado Bertoletti</span>
          <span>CNPJ: 92.559.343/0001-09</span>
          <span>Av. João Muñiz Reis, 1218 · Frederico Westphalen - RS</span>
        </div>
        <Link
          href="/politica-de-privacidade"
          className="w-fit font-medium text-[#A01717] underline-offset-4 hover:underline"
        >
          Política de Privacidade
        </Link>
      </div>
    </footer>
  );
}
