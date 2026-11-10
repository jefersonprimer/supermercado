import Image from "next/image";
import Link from "next/link";

export default function AuthHeader() {
  return (
    <header className="h-20 shrink-0 border-b border-gray-100 bg-white sm:h-24">
      <div className="mx-auto flex h-full max-w-7xl items-center px-5 sm:px-8">
        <Link href="/" aria-label="Supermercado Bertoletti — página inicial">
          <Image
            src="/logo-name.png"
            alt="Supermercado Bertoletti"
            width={220}
            height={64}
            priority
            className="h-10 w-auto object-contain sm:h-12"
          />
        </Link>
      </div>
    </header>
  );
}
