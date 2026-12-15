// Scenarios from ../src/primitive.spec.md
import { expect, test, type Page } from '@playwright/test'
import { button, dialog, play, point, preview, status, stone, stones } from './helpers.ts'

const KO = 'B(1,0) W(2,0) B(0,1) W(3,1) B(1,2) W(2,2) B(8,8) W(1,1) B(2,1)'

const captures = (page: Page, color: 'Black' | 'White') =>
  page.getByTestId(`captures-${color.toLowerCase()}`)
const message = (page: Page) => page.getByTestId('message')

test.beforeEach(async ({ page }) => {
  await page.goto('/')
})

test('Capturing a single stone', async ({ page }) => {
  await play(page, 'B(1,0) W(1,1) B(0,1) W(8,8) B(2,1) W(8,7) B(1,2)')
  await expect(stone(page, 1, 1)).toHaveCount(0)
  await expect(captures(page, 'Black')).toHaveText('Black has captured 1')
})

test('Capturing a group', async ({ page }) => {
  await play(page, 'B(0,1) W(0,0) B(1,1) W(1,0) B(2,0)')
  await expect(stone(page, 0, 0)).toHaveCount(0)
  await expect(stone(page, 1, 0)).toHaveCount(0)
  await expect(captures(page, 'Black')).toHaveText('Black has captured 2')
})

test('Suicide is refused', async ({ page }) => {
  await play(page, 'B(8,8) W(1,0) B(8,7) W(0,1)')
  await point(page, 0, 0).click()
  await expect(stone(page, 0, 0)).toHaveCount(0)
  await expect(status(page)).toHaveText("Black's turn")
  await expect(message(page)).toHaveText('Suicide is not allowed')
})

test('Retaking a ko is refused', async ({ page }) => {
  await play(page, KO)
  await point(page, 1, 1).click()
  await expect(stone(page, 2, 1)).toHaveAttribute('data-stone', 'black')
  await expect(status(page)).toHaveText("White's turn")
  await expect(message(page)).toHaveText('Ko: you cannot retake yet')
  // The message goes at the next accepted action.
  await point(page, 6, 6).click()
  await expect(message(page)).toHaveText('')
})

test('A ko can be retaken after playing elsewhere', async ({ page }) => {
  await play(page, KO)
  await play(page, 'W(6,6) B(6,7) W(1,1)')
  await expect(stone(page, 2, 1)).toHaveCount(0)
  await expect(captures(page, 'White')).toHaveText('White has captured 1')
})

test('Two passes end the game', async ({ page }) => {
  await button(page, 'Pass').click()
  await button(page, 'Pass').click()
  await expect(status(page)).toHaveText('Game over: both players passed')
  // The point is marked disabled, which Playwright would wait on. Click it as a person could.
  await point(page, 4, 4).click({ force: true })
  await expect(stones(page)).toHaveCount(0)
  await expect(preview(page)).toHaveCount(0)
  await expect(button(page, 'Pass')).toBeDisabled()
  await expect(button(page, 'Resign')).toBeDisabled()
})

test('Passes that are not in a row', async ({ page }) => {
  await button(page, 'Pass').click()
  await play(page, 'W(4,4)')
  await button(page, 'Pass').click()
  await expect(status(page)).toHaveText("White's turn")
})

test('Resigning', async ({ page }) => {
  await button(page, 'Resign').click()
  await expect(dialog(page)).toContainText('Black resigns and White wins')
  await dialog(page).getByRole('button', { name: 'Resign', exact: true }).click()
  await expect(dialog(page)).toHaveCount(0)
  await expect(status(page)).toHaveText('Game over: White wins by resignation')
})

test('Cancelling a resignation', async ({ page }) => {
  await button(page, 'Resign').click()
  await dialog(page).getByRole('button', { name: 'Keep playing', exact: true }).click()
  await expect(dialog(page)).toHaveCount(0)
  await expect(status(page)).toHaveText("Black's turn")

  // Escape cancels too.
  await button(page, 'Resign').click()
  await expect(dialog(page)).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(dialog(page)).toHaveCount(0)
  await expect(status(page)).toHaveText("Black's turn")
})

test('Starting again', async ({ page }) => {
  await play(page, 'B(0,1) W(0,0) B(1,0)')
  await button(page, 'Pass').click()
  await button(page, 'Pass').click()
  // A finished game must not ask.
  await button(page, 'New game').click()
  await expect(dialog(page)).toHaveCount(0)
  await expect(stones(page)).toHaveCount(0)
  await expect(captures(page, 'Black')).toHaveText('Black has captured 0')
  await expect(captures(page, 'White')).toHaveText('White has captured 0')
  await expect(status(page)).toHaveText("Black's turn")
})

test('Abandoning a game in progress', async ({ page }) => {
  await play(page, 'B(3,3)')
  await button(page, 'New game').click()
  await expect(dialog(page)).toContainText('abandons it')
  await dialog(page).getByRole('button', { name: 'Keep playing', exact: true }).click()
  await expect(dialog(page)).toHaveCount(0)
  await expect(stones(page)).toHaveCount(1)

  await button(page, 'New game').click()
  await dialog(page).getByRole('button', { name: 'Abandon game', exact: true }).click()
  await expect(dialog(page)).toHaveCount(0)
  await expect(stones(page)).toHaveCount(0)
})
