import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { GenieExperienceShowcase } from "@/components/home/genie-experience-showcase";

describe("GenieExperienceShowcase", () => {
  it("renders Experience A Taste DNA preview and reacts to slider changes", () => {
    render(<GenieExperienceShowcase />);

    expect(screen.getByText(/Your Taste Has a Personality/i)).toBeInTheDocument();
    expect(screen.getByText(/demonstration preview/i)).toBeInTheDocument();
    expect(screen.getByText("The Bold Explorer")).toBeInTheDocument();

    const spiceSlider = screen.getByLabelText(/Mild to Spicy/i);
    const savourySlider = screen.getByLabelText(/Sweet to Savoury/i);
    fireEvent.change(spiceSlider, { target: { value: "20" } });
    fireEvent.change(savourySlider, { target: { value: "20" } });

    expect(screen.getByText("The Silken Indulger")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Discover Your Taste DNA/i })).toHaveAttribute(
      "href",
      "/taste-dna",
    );
  });

  it("switches to Experience B Food Quests map and expands selected quest", async () => {
    render(<GenieExperienceShowcase />);

    fireEvent.click(screen.getByRole("tab", { name: /Food Quests/i }));
    expect(await screen.findByText(/Demo Mission Map/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Under ₹250/i }));
    expect(
      await screen.findByRole("heading", { name: /Smart Meal Under ₹250/i }),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Start Your First Food Quest/i })).toHaveAttribute(
      "href",
      "/quests",
    );
  });
});
