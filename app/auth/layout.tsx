import MaxWidthWrapper from "@/components/global/max-width-wrapper";
import Navbar from "@/components/navigation/navbar";
import Footer from "@/components/navigation/footer";

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-col bg-background overflow-x-clip">
      <Navbar />
      <main className="flex flex-1 items-center justify-center py-8 sm:py-12">
        <MaxWidthWrapper className="flex justify-center">
          {children}
        </MaxWidthWrapper>
      </main>
      <Footer />
    </div>
  );
}
