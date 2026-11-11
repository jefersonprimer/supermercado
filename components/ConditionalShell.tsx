"use client";

import { usePathname } from "next/navigation";
import { Suspense } from "react";
import Header from "@/components/Header";
import AuthHeader from "@/components/AuthHeader";
import AuthFooter from "@/components/AuthFooter";

import Footer from "@/components/Footer";
import CartToast from "@/components/CartToast";
import AnnouncementBar from "@/components/AnnouncementBar";
import CookieConsent from "@/components/CookieConsent";
import SubHeader from "./SubHeader";

const BLACK_WEEK_ROUTES = ["/black-week"];

function ConditionalShellContent({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isBlackWeek = BLACK_WEEK_ROUTES.some(
    (route) => pathname === route || pathname.startsWith(route + "/"),
  );
  const isAuthPage = [
    "/login",
    "/signup",
    "/cadastro",
    "/recuperar-senha",
  ].some((route) => pathname === route || pathname.startsWith(`${route}/`));

  if (isBlackWeek) {
    // A rota /black-week tem seu próprio layout com header/subheader temáticos
    return (
      <>
        {children}
        <CookieConsent />
      </>
    );
  }

  if (isAuthPage) {
    return (
      <>
        <AuthHeader />
        {children}
        <AuthFooter />
        <CookieConsent />
      </>
    );
  }

  return (
    <>
      <AnnouncementBar />
      <Header />
      <SubHeader />

      <CartToast />
      {children}
      <Footer />
      <CookieConsent />
    </>
  );
}

export default function ConditionalShell({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense fallback={children}>
      <ConditionalShellContent>{children}</ConditionalShellContent>
    </Suspense>
  );
}
