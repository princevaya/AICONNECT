import AnimationContainer from "@/components/global/animation-container";
import MaxWidthWrapper from "@/components/global/max-width-wrapper";
import PricingCards from "@/components/ui/pricing-cards";

import { BentoCard, BentoGrid, CARDS } from "@/components/ui/bento-grid";
import { BorderBeam } from "@/components/ui/border-beam";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { LampContainer } from "@/components/ui/lamp";
import MagicBadge from "@/components/ui/magic-badge";
import { MagicCard } from "@/components/ui/magic-card";
import { COMPANIES, PROCESS, REVIEWS } from "@/constants/misc";
import { ArrowRightIcon, CreditCardIcon, StarIcon } from "lucide-react";
import Image from "next/image";
import Link from "next/link";

const HomePage = async () => {
  return (
    <div className="w-full min-w-0 overflow-x-clip scrollbar-hide">
      <MaxWidthWrapper>
        <div className="flex flex-col items-center justify-center w-full text-center bg-linear-to-t from-background">
          <AnimationContainer className="flex flex-col items-center justify-center w-full text-center">
            <Link
              href="/#features"
              className="group relative grid overflow-hidden rounded-full px-4 py-1 shadow-[0_1000px_0_0_hsl(0_0%_20%)_inset] transition-colors duration-200"
            >
              <span>
                <span className="spark mask-gradient absolute inset-0 h-full w-full animate-flip overflow-hidden rounded-full [mask:linear-gradient(white,transparent_50%)] before:absolute before:aspect-square before:w-[200%] before:-rotate-90 before:animate-rotate before:bg-[conic-gradient(from_0deg,transparent_0_340deg,white_360deg)] before:content-[''] before:inset-[0_auto_auto_50%] before:[translate:-50%_-15%]" />
              </span>
              <span className="backdrop absolute inset-px rounded-full bg-card transition-colors duration-200 group-hover:bg-popover" />
              <span className="h-full w-full blur-md absolute bottom-0 inset-x-0 bg-linear-to-tr from-primary/20" />
              <span className="z-10 py-0.5 text-xs sm:text-sm text-card-foreground flex items-center justify-center gap-1">
                ✨ Advanced AI
                <ArrowRightIcon className="ml-1 size-3 transition-transform duration-300 ease-in-out group-hover:translate-x-0.5" />
              </span>
            </Link>
            <h1 className="text-foreground text-center py-4 sm:py-6 text-4xl font-medium tracking-tight text-balance sm:text-6xl md:text-7xl lg:text-8xl leading-[1.12]! w-full font-heading">
              AI{" "}
              <span className="text-transparent bg-linear-to-r from-violet-500 to-fuchsia-500 bg-clip-text inline-block">
                Interview{" "}
              </span>
              <span className="text-transparent bg-linear-to-r from-violet-500 to-fuchsia-500 bg-clip-text inline-block">
                Hire
              </span>{" "}
              Smarter
            </h1>
            <p className="mb-8 sm:mb-10 text-base sm:text-lg md:text-xl tracking-tight text-muted-foreground text-balance max-w-2xl px-2">
              Experience the future of recruitment with our AI-powered platform.{" "}
              <span className="inline sm:block sm:mt-1">
                Streamline your hiring process and find the perfect candidates
                faster than ever before.
              </span>
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 z-20">
              <Button asChild size="lg" className="h-11 px-6">
                <Link href="/auth/sign-up" className="flex items-center">
                  Start creating for free
                  <ArrowRightIcon className="w-4 h-4 ml-2" />
                </Link>
              </Button>
              <Button asChild size="lg" variant="outline" className="h-11 px-6">
                <Link href="/dashboard">Open Dashboard</Link>
              </Button>
            </div>
          </AnimationContainer>

          <AnimationContainer
            delay={0.2}
            className="relative pt-12 pb-12 sm:pt-16 sm:pb-16 md:py-24 px-0 sm:px-2 bg-transparent w-full"
          >
            <div className="absolute md:top-[10%] left-1/2 gradient w-3/4 -translate-x-1/2 h-1/4 md:h-1/3 inset-0 blur-[5rem] animate-image-glow" />
            <div className="relative rounded-xl p-1.5 sm:p-2 ring-1 ring-inset ring-foreground/20 lg:rounded-2xl bg-background/50 backdrop-blur-3xl overflow-hidden">
              <BorderBeam size={250} duration={12} delay={9} />
              <Image
                src="/assets/dashboard-dark.svg"
                alt="Dashboard"
                width={1200}
                height={1200}
                quality={100}
                className="w-full h-auto rounded-md lg:rounded-xl bg-foreground/10 ring-1 ring-border"
              />
              <div className="pointer-events-none absolute -bottom-4 inset-x-0 w-full h-1/2 bg-linear-to-t from-background z-20" />
              <div className="pointer-events-none absolute bottom-0 md:-bottom-8 inset-x-0 w-full h-1/4 bg-linear-to-t from-background z-30" />
            </div>
          </AnimationContainer>
        </div>
      </MaxWidthWrapper>

      <MaxWidthWrapper>
        <AnimationContainer delay={0.4}>
          <div className="py-10 sm:py-14">
            <div className="mx-auto px-2 sm:px-4 md:px-8">
              <h2 className="text-center text-xs sm:text-sm font-medium font-heading text-muted-foreground uppercase tracking-wider">
                Trusted by the best in the industry
              </h2>
              <div className="mt-6 sm:mt-8">
                <ul className="flex flex-wrap items-center gap-x-6 gap-y-5 md:gap-x-14 justify-center">
                  {COMPANIES.map((company) => (
                    <li key={company.name}>
                      <Image
                        src={company.logo}
                        alt={company.name}
                        width={80}
                        height={80}
                        quality={100}
                        className="w-20 sm:w-28 h-auto"
                      />
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </AnimationContainer>
      </MaxWidthWrapper>

      <MaxWidthWrapper className="pt-8 sm:pt-10 scroll-mt-20" >
        <div id="features" className="scroll-mt-20">
          <AnimationContainer delay={0.1}>
            <div className="flex flex-col w-full items-center justify-center py-6 sm:py-8">
              <MagicBadge title="Features" />
              <h2 className="text-center text-2xl sm:text-3xl md:text-5xl leading-[1.15]! font-medium font-heading text-foreground mt-5">
                AIConnect offers everything you need to streamline your hiring
                process
              </h2>
              <p className="mt-4 text-center text-base sm:text-lg text-muted-foreground max-w-lg">
                AIConnect is your ultimate AI-powered recruitment platform,
                designed to streamline hiring and connect you with top talent
                effortlessly.
              </p>
            </div>
          </AnimationContainer>
          <AnimationContainer delay={0.2}>
            <BentoGrid className="py-6 sm:py-8">
              {CARDS.map((feature, idx) => (
                <BentoCard key={idx} {...feature} />
              ))}
            </BentoGrid>
          </AnimationContainer>
        </div>
      </MaxWidthWrapper>

      <MaxWidthWrapper className="py-8 sm:py-10">
        <div id="process" className="scroll-mt-20">
          <AnimationContainer delay={0.1}>
            <div className="flex flex-col items-center justify-center w-full py-6 sm:py-8 max-w-xl mx-auto">
              <MagicBadge title="The Process" />
              <h2 className="text-center text-2xl sm:text-3xl md:text-5xl leading-[1.15]! font-medium font-heading text-foreground mt-5">
                How to get started with AIConnect
              </h2>
              <p className="mt-4 text-center text-base sm:text-lg text-muted-foreground max-w-lg">
                Getting started with AIConnect is easy. Follow these simple steps
                to revolutionize your hiring process.
              </p>
            </div>
          </AnimationContainer>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 w-full py-6 sm:py-8 gap-4 md:gap-8">
            {PROCESS.map((process, id) => (
              <AnimationContainer delay={0.2 * id} key={id} className="w-full">
                <MagicCard className="group py-6 md:py-8 rounded-2xl h-full">
                  <div className="flex flex-col items-start justify-center w-full">
                    <process.icon
                      strokeWidth={1.5}
                      className="w-9 h-9 sm:w-10 sm:h-10 text-foreground"
                    />
                    <div className="flex flex-col relative items-start w-full">
                      <span className="absolute -top-6 right-0 border-2 border-border text-foreground font-medium text-xl sm:text-2xl rounded-full w-10 h-10 sm:w-12 sm:h-12 flex items-center justify-center pt-0.5">
                        {id + 1}
                      </span>
                      <h3 className="text-base mt-6 font-medium text-foreground">
                        {process.title}
                      </h3>
                      <p className="mt-2 text-sm text-muted-foreground">
                        {process.description}
                      </p>
                    </div>
                  </div>
                </MagicCard>
              </AnimationContainer>
            ))}
          </div>
        </div>
      </MaxWidthWrapper>

      <MaxWidthWrapper className="py-8 sm:py-10">
        <div id="pricing" className="scroll-mt-20">
          <AnimationContainer delay={0.1}>
            <div className="flex flex-col items-center justify-center w-full py-6 sm:py-8 max-w-xl mx-auto">
              <MagicBadge title="Simple Pricing" />
              <h2 className="text-center text-2xl sm:text-3xl md:text-5xl leading-[1.15]! font-medium font-heading text-foreground mt-5">
                Choose a plan that works for you
              </h2>
              <p className="mt-4 text-center text-base sm:text-lg text-muted-foreground max-w-lg">
                Transparent pricing with no hidden fees. Upgrade or downgrade
                anytime as your needs change.
              </p>
            </div>
          </AnimationContainer>
          <AnimationContainer delay={0.2}>
            <PricingCards />
          </AnimationContainer>
          <AnimationContainer delay={0.3}>
            <div className="flex flex-wrap items-center justify-center gap-6 mt-10 max-w-5xl mx-auto w-full">
              <div className="flex items-center gap-2">
                <CreditCardIcon className="w-5 h-5 text-foreground" />
                <span className="text-sm sm:text-base text-muted-foreground">
                  No credit card required
                </span>
              </div>
            </div>
          </AnimationContainer>
        </div>
      </MaxWidthWrapper>

      <MaxWidthWrapper className="py-8 sm:py-10">
        <div id="testimonials" className="scroll-mt-20">
          <AnimationContainer delay={0.1}>
            <div className="flex flex-col items-center justify-center w-full py-6 sm:py-8 max-w-xl mx-auto">
              <MagicBadge title="Our Customers" />
              <h2 className="text-center text-2xl sm:text-3xl md:text-5xl leading-[1.15]! font-medium font-heading text-foreground mt-5">
                What our users are saying
              </h2>
              <p className="mt-4 text-center text-base sm:text-lg text-muted-foreground max-w-lg">
                Here&apos;s what some of our users have to say about AIConnect.
              </p>
            </div>
          </AnimationContainer>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-6 py-8">
            {REVIEWS.map((review, index) => (
              <AnimationContainer delay={0.05 * index} key={review.username} className="w-full">
                <MagicCard className="md:p-0 h-full">
                  <Card className="flex flex-col w-full border-none h-full bg-transparent">
                    <CardHeader className="space-y-0 bg-transparent">
                      <CardTitle className="text-base sm:text-lg font-medium text-foreground">
                        {review.name}
                      </CardTitle>
                      <CardDescription>{review.username}</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4 pb-4 bg-transparent flex-1">
                      <p className="text-sm sm:text-base text-muted-foreground">{review.review}</p>
                    </CardContent>
                    <CardFooter className="w-full space-x-1 mt-auto bg-transparent">
                      {Array.from({ length: review.rating }, (_, i) => (
                        <StarIcon
                          key={i}
                          className="w-4 h-4 fill-yellow-500 text-yellow-500"
                        />
                      ))}
                    </CardFooter>
                  </Card>
                </MagicCard>
              </AnimationContainer>
            ))}
          </div>
        </div>
      </MaxWidthWrapper>

      <MaxWidthWrapper className="mt-8 sm:mt-16 pb-10 overflow-x-clip scrollbar-hide">
        <AnimationContainer delay={0.1}>
          <LampContainer>
            <div className="flex flex-col items-center justify-center relative w-full text-center">
              <h2 className="bg-linear-to-b from-foreground to-muted-foreground py-2 sm:py-4 bg-clip-text text-center text-3xl sm:text-4xl md:text-6xl lg:text-7xl leading-[1.15]! font-medium font-heading tracking-tight text-transparent">
                Ready to revolutionize your hiring process?
              </h2>
              <p className="text-muted-foreground mt-4 max-w-md mx-auto text-sm sm:text-base">
                Get started with AIConnect today and discover the power of
                AI-driven recruitment.
              </p>
              <div className="mt-6">
                <Button asChild size="lg">
                  <Link href="/auth/sign-up" className="inline-flex items-center">
                    Get started for free
                    <ArrowRightIcon className="w-4 h-4 ml-2" />
                  </Link>
                </Button>
              </div>
            </div>
          </LampContainer>
        </AnimationContainer>
      </MaxWidthWrapper>
    </div>
  );
};

export default HomePage;
