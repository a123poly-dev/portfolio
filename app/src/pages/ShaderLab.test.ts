import { readFileSync } from "node:fs"
import { expect, test } from "vitest"

test("the Shader Lab route serves the interactive page before the portfolio fallback", () => {
  const { rewrites } = JSON.parse(readFileSync("vercel.json", "utf8"))
  const route = rewrites.find(({ source }: { source: string }) =>
    new RegExp("^" + source + "$").test("/craft/shaders")
  )

  expect(route.destination).toBe("/craft/shaders.html")
  const page = readFileSync("public" + route.destination, "utf8")
  expect(page).toContain("<title>Shader Lab · apoly</title>")
  expect(page).toContain("navigator.gpu")
  expect(page).toContain("Gradients by:")
  expect(page).not.toContain("APP_CODE")
})
