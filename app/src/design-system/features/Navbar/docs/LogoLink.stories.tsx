import type { Meta, StoryObj } from "@storybook/react-vite"
import { expect, fn, userEvent, waitFor, within } from "storybook/test"
import { LogoLink } from "../LogoLink"

const meta: Meta<typeof LogoLink> = {
  title: "Features/Navbar/LogoLink",
  component: LogoLink,
  tags: ["autodocs"],
  args: { onSoaked: fn() },
  decorators: [
    (Story) => (
      <div style={{ display: "inline-block", padding: 24 }}>
        <Story />
      </div>
    ),
  ],
  parameters: {
    docs: {
      description: {
        component:
          "Nav logo. On hover it falls as an ink drop, splats and settles back into the P. On click it soaks into the paper, and only then the main page opens. A second click, a click with a modifier key and reduced motion open the page at once.",
      },
    },
  },
}

export default meta

type Story = StoryObj<typeof LogoLink>

export const Default: Story = {}

/** The page opens only after the logo has disappeared. */
export const Click: Story = {
  play: async ({ args, canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole("link", { name: "Home" }))
    await expect(args.onSoaked).not.toHaveBeenCalled()

    await waitFor(() => expect(args.onSoaked).toHaveBeenCalledTimes(1), { timeout: 4000 })
    for (const shape of canvasElement.querySelectorAll("svg > path, svg > circle")) {
      const isHidden =
        shape.getAttribute("visibility") === "hidden" || shape.getAttribute("opacity") === "0"
      await expect(isHidden).toBe(true)
    }
  },
}

/** Back restores the page mid-animation: the logo returns and nothing opens. */
export const RestoredByBack: Story = {
  play: async ({ args, canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole("link", { name: "Home" }))
    window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true }))

    await new Promise((resolve) => setTimeout(resolve, 2300))
    await expect(args.onSoaked).not.toHaveBeenCalled()
    await expect(canvasElement.querySelector("svg > path")).toHaveAttribute("opacity", "1")
  },
}
