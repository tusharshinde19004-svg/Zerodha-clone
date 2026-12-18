
import React from "react";
import { render, screen } from "@testing-library/react";
import "@testing-library/jest-dom";
import Hero from "../home/Hero";

describe("Hero Component", () => {
    test("render singup button", () => {
        render(<Hero />);

        const singupButton = screen.getByRole("button", {name: /signup now/i});

        expect(singupButton).toBeInTheDocument();
        expect(singupButton).toHaveClass("btn-primary");
    });
});
