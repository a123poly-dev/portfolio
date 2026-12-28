import type { Meta, StoryObj } from "@storybook/react-vite"
import { expect, fn, userEvent, waitFor, within } from "storybook/test"
import { LogoLink } from "../LogoLink"

const meta: Meta<typeof LogoLink> = {
  title: "Features/Navbar/LogoLink",
  component: LogoLink,
  tags: ["autodocs"],
  args: { onBlot: fn() },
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
          "Nav logo. On hover it falls as an ink drop, splats and settles back into the P. On click it turns into a blot and the main page opens. While it loads, the blot breaks into three puddles that dry up. A second click, a click with a modifier key and reduced motion open the page at once.",
      },
    },
  },
}

export default meta

type Story = StoryObj<typeof LogoLink>

export const Default: Story = {}

/** The page opens while the blot is still whole. */
export const Click: Story = {
  play: async ({ args, canvasElement }) => {
    const blot = canvasElement.querySelector("svg > path:last-of-type")
    await userEvent.click(within(canvasElement).getByRole("link", { name: "Home" }))
    await expect(args.onBlot).not.toHaveBeenCalled()

    await waitFor(() => expect(args.onBlot).toHaveBeenCalled(), { timeout: 3000 })
    await expect(blot?.getAttribute("d")?.match(/Z/g)).toHaveLength(1)

    await waitFor(() => expect(blot).toHaveAttribute("visibility", "hidden"), { timeout: 3000 })
    await expect(args.onBlot).toHaveBeenCalledTimes(1)
  },
}

/** Back restores the page mid-animation: the logo returns and nothing opens. */
export const RestoredByBack: Story = {
  play: async ({ args, canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole("link", { name: "Home" }))
    window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true }))

    await new Promise((resolve) => setTimeout(resolve, 2500))
    await expect(args.onBlot).not.toHaveBeenCalled()
    await expect(canvasElement.querySelector("svg > path")).toHaveAttribute("opacity", "1")
  },
}
