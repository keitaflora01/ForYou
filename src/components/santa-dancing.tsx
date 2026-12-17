"use client";
import { DotLottieReact } from "@lottiefiles/dotlottie-react";

export default function SantaDancing() {
    return (
        <DotLottieReact
            src="/animations/santa.json"
            loop
            autoplay
            className="size-96 lg:size-100"
        />
    );
}