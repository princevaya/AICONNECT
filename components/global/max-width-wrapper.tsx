import { cn } from "@/lib/utils";
import React from 'react';

interface Props {
    className?: string;
    children: React.ReactNode;
}

const MaxWidthWrapper = ({ className, children }: Props) => {
    return (
        <section className={cn(
            "h-full mx-auto w-full max-w-full md:max-w-[1440px] px-4 md:px-10 lg:px-16 2xl:px-20",
            className,
        )}>
            {children}
        </section>
    )
};

export default MaxWidthWrapper