import Navbar from "@/components/navigation/navbar";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import Footer from "@/components/navigation/footer";

const NotFound = () => {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <Navbar />
      <main className="relative flex flex-1 flex-col items-center justify-center px-4 py-16">
        <div className="flex flex-col items-center justify-center mx-auto text-center">
          <span className="text-sm font-medium px-3.5 py-1 rounded-md bg-linear-to-br from-violet-400 to-purple-600 text-white">
            404
          </span>
          <h1 className="text-3xl md:text-5xl font-bold text-foreground mt-5">
            Not Found
          </h1>
          <p className="text-sm sm:text-base text-muted-foreground font-medium mt-4 mx-auto max-w-xl leading-relaxed">
            The page you are looking for does not exist. But don&apos;t worry,
            we&apos;ve got you covered. You can{" "}
            <Link href="/help" className="text-foreground underline underline-offset-4 hover:text-primary">
              contact us
            </Link>
            .
          </p>
          <Button asChild className="mt-8">
            <Link href="/">Back to homepage</Link>
          </Button>
        </div>
      </main>
      <Footer />
    </div>
  );
};

export default NotFound;
