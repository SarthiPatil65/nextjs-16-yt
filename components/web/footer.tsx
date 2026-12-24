import { Shield } from "lucide-react";
import Link from "next/link";

export function Footer() {
  return (
    <footer className="mt-16 border-t py-8">
      <div className="flex flex-col items-center justify-between gap-4 sm:flex-row">
        <div className="text-center sm:text-left">
          <Link href="/" className="text-xl font-bold">
            Next
            <span className="text-primary">Pro</span>
          </Link>
          <p className="mt-1 text-xs text-muted-foreground">
            © 2026 NextPro Blog. All rights reserved.
          </p>
        </div>

        <nav className="flex flex-wrap items-center justify-center gap-5 text-sm text-muted-foreground">
          <Link href="/" className="hover:text-foreground">
            Home
          </Link>
          <Link href="/blog" prefetch={false} className="hover:text-foreground">
            Blog
          </Link>
          <Link href="/user/request" className="hover:text-foreground">
            Request Access
          </Link>
          <Link href="/user/login" className="hover:text-foreground">
            User Login
          </Link>
          <Link
            href="/admin/login"
            className="inline-flex items-center gap-1.5 font-medium text-foreground/80 hover:text-primary"
          >
            <Shield className="size-3.5 text-primary" />
            Admin Login
          </Link>
        </nav>
      </div>
    </footer>
  );
}
