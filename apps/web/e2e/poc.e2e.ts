// Scenarios from ../src/board/poc.spec.md
import { expect, test } from '@playwright/test'
import { button, play, point, preview, status, stone, stones } from './helpers.ts'

test.beforeEach(async ({ page }) => {
  await page.goto('/')
})

test('Board renders on load', async ({ page }) => {
  await expect(page.getByRole('button', { name: /^Intersection/ })).toHaveCount(81)
  await expect(stones(page)).toHaveCount(0)
})

test('Stone placement on empty intersection', async ({ page }) => {
  await play(page, 'B(3,3)')
  await expect(stone(page, 3, 3)).toHaveAttribute('data-stone', 'black')
  await expect(stones(page)).toHaveCount(1)
  await expect(status(page)).toHaveText("White's turn")
})

test('Stone placement on occupied intersection', async ({ page }) => {
  await play(page, 'B(3,3)')
  await point(page, 3, 3).click()
  await expect(stones(page)).toHaveCount(1)
  await expect(stone(page, 3, 3)).toHaveAttribute('data-stone', 'black')
  await expect(status(page)).toHaveText("White's turn")
})

test('Turn alternates correctly', async ({ page }) => {
  await play(page, 'B(2,2) W(4,4)')
  await expect(status(page)).toHaveText("Black's turn")
})

test('Turn indicator reflects current player', async ({ page }) => {
  await expect(status(page)).toHaveText("Black's turn")
  await play(page, 'B(0,0)')
  await expect(status(page)).toHaveText("White's turn")
})

test('Hover shows a preview stone', async ({ page }) => {
  await point(page, 5, 5).hover()
  await expect(preview(page)).toHaveAttribute('data-preview', 'black')
  await page.mouse.move(0, 0)
  await expect(preview(page)).toHaveCount(0)
})

test('No preview over an occupied intersection', async ({ page }) => {
  await play(page, 'B(3,3)')
  await point(page, 3, 3).hover()
  await expect(preview(page)).toHaveCount(0)
})

test('Passing gives up the turn', async ({ page }) => {
  await button(page, 'Pass').click()
  await expect(stones(page)).toHaveCount(0)
  await expect(status(page)).toHaveText("White's turn")
})

test('The board marks its star points', async ({ page }) => {
  const stars = page.locator('[data-star]')
  await expect(stars).toHaveCount(5)
  const at = async () =>
    (await stars.evaluateAll((els) => els.map((el) => el.getAttribute('data-star')))).toSorted()
  expect(await at()).toEqual(['2,2', '2,6', '4,4', '6,2', '6,6'])

  // A point holding a stone shows the stone alone.
  await point(page, 4, 4).click()
  await expect(stone(page, 4, 4)).toBeVisible()
  expect(await at()).toEqual(['2,2', '2,6', '6,2', '6,6'])
})
