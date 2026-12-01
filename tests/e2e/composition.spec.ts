import { test, expect, type Page } from '@playwright/test'
import { resolve } from 'node:path'

async function importDemo(page: Page) {
  await page.goto('./')
  await expect(page.getByRole('button', { name: 'Adicionar peça', exact: true })).toBeEnabled()
  await page.getByRole('button', { name: /Dados e etiquetas/ }).last().click()
  page.once('dialog', dialog => dialog.accept())
  await page.getByLabel('Ficheiro de backup').setInputFiles(resolve('examples/closet-demo.json'))
  await expect(page.getByRole('dialog').getByRole('status')).toContainText('concluída')
  await page.getByRole('button', { name: 'Fechar', exact: true }).click()
  await page.getByRole('link', { name: /Outfits/ }).click()
}
async function newComposition(page: Page) {
  await importDemo(page)
  await page.getByRole('button', { name: 'Criar outfit', exact: true }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('Nome', { exact: true }).fill('Look com composição')
  for (const name of ['T-shirt branca', 'Jeans azuis', 'Sapatilhas brancas']) await dialog.getByRole('checkbox', { name, exact: true }).check()
  await expect(dialog.locator('.composition-item')).toHaveCount(3)
  return dialog
}
const geometry = (page: Page, pieceId = 'demo-tshirt') => page.locator(`.composition-board .composition-item[data-piece-id="${pieceId}"]`).evaluate(element => ({ x: parseFloat((element as HTMLElement).style.left), y: parseFloat((element as HTMLElement).style.top), width: parseFloat((element as HTMLElement).style.width) }))

test('pré-visualização mantém a proporção da prancha em cartões estreitos e no telemóvel', async ({ page }) => {
  const dialog = await newComposition(page)
  await dialog.getByRole('button', { name: 'Guardar outfit', exact: true }).click()
  const preview = page.getByRole('button', { name: 'Ver Look com composição', exact: true }).locator('.composition-preview')
  await expect(preview).toBeVisible()
  // Above this breakpoint the preview is 300px tall, while auto-fill creates
  // five narrow cards. A forced height plus max-width previously stretched it.
  for (const viewport of [{ width: 1500, height: 1000 }, { width: 390, height: 844 }]) {
    await page.setViewportSize(viewport)
    await preview.scrollIntoViewIfNeeded()
    await expect.poll(async () => preview.evaluate(element => {
      const bounds = element.getBoundingClientRect()
      const board = element.querySelector('.composition-preview-board')!.getBoundingClientRect()
      return board.width > 0 && board.height > 0
        && Math.abs(board.width / board.height - 4 / 5) < 0.01
        && board.width <= bounds.width + 1 && board.height <= bounds.height + 1
    })).toBe(true)
  }
})

test('composição com rato, teclado, tamanho, camadas e cancelamento', async ({ page }) => {
  const errors: string[] = []; page.on('pageerror', error => errors.push(error.message))
  const dialog = await newComposition(page)
  const move = dialog.getByRole('button', { name: 'Mover T-shirt branca', exact: true })
  await move.scrollIntoViewIfNeeded()
  await move.focus()
  const initial = await geometry(page)
  await move.press('ArrowRight')
  await move.press('Shift+ArrowDown')
  expect((await geometry(page)).x).toBeCloseTo(initial.x + 1)
  expect((await geometry(page)).y).toBeCloseTo(initial.y + 5)
  await dialog.getByRole('button', { name: /Desfazer/ }).click()
  expect((await geometry(page)).y).toBeCloseTo(initial.y)
  await dialog.getByRole('button', { name: /Refazer/ }).click()
  expect((await geometry(page)).y).toBeCloseTo(initial.y + 5)

  await move.scrollIntoViewIfNeeded()
  const bounds = (await move.boundingBox())!
  const beforeDrag = await geometry(page)
  await page.mouse.move(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2)
  await page.mouse.down()
  await page.mouse.move(bounds.x + bounds.width / 2 + 25, bounds.y + bounds.height / 2 + 20, { steps: 5 })
  await page.mouse.up()
  expect((await geometry(page)).x).toBeGreaterThan(beforeDrag.x)
  expect((await geometry(page)).y).toBeGreaterThan(beforeDrag.y)

  const beforeEscape = await geometry(page), escapeBounds = (await move.boundingBox())!
  await page.mouse.move(escapeBounds.x + 20, escapeBounds.y + 20)
  await page.mouse.down()
  await page.mouse.move(escapeBounds.x + 45, escapeBounds.y + 40, { steps: 4 })
  await page.keyboard.press('Escape')
  await page.mouse.up()
  await expect(dialog).toBeVisible()
  expect(await geometry(page)).toEqual(beforeEscape)

  const resize = dialog.getByRole('button', { name: 'Redimensionar T-shirt branca', exact: true })
  await resize.scrollIntoViewIfNeeded()
  const resizeBounds = (await resize.boundingBox())!, beforeResize = await geometry(page)
  await page.mouse.move(resizeBounds.x + resizeBounds.width / 2, resizeBounds.y + resizeBounds.height / 2)
  await page.mouse.down()
  await page.mouse.move(resizeBounds.x + resizeBounds.width / 2 + 15, resizeBounds.y + resizeBounds.height / 2 + 15, { steps: 4 })
  await page.mouse.up()
  expect((await geometry(page)).width).toBeGreaterThan(beforeResize.width)
  // Growing the item can move its handle below the dialog's scroll viewport.
  await resize.scrollIntoViewIfNeeded()
  const growSize = await geometry(page), shrinkBounds = (await resize.boundingBox())!
  expect(await resize.evaluate(element => {
    const bounds = element.getBoundingClientRect()
    return element.contains(document.elementFromPoint(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2))
  })).toBe(true)
  await page.mouse.move(shrinkBounds.x + shrinkBounds.width / 2, shrinkBounds.y + shrinkBounds.height / 2)
  await page.mouse.down()
  await page.mouse.move(shrinkBounds.x + shrinkBounds.width / 2 - 12, shrinkBounds.y + shrinkBounds.height / 2, { steps: 4 })
  await page.mouse.up()
  expect((await geometry(page)).width).toBeLessThan(growSize.width)
  await dialog.getByLabel('Posição horizontal', { exact: true }).fill('999')
  const bounded = await geometry(page)
  expect(bounded.x + bounded.width).toBeCloseTo(100)
  await dialog.getByRole('button', { name: 'Trazer para a frente', exact: true }).click()
  await expect(dialog.locator('.composition-item').last()).toHaveAttribute('data-piece-id', 'demo-tshirt')
  await dialog.getByRole('radio', { name: 'Sálvia', exact: true }).check()
  await expect(dialog.getByLabel('Prancha do outfit')).toHaveClass(/composition-background-sage/)
  const saved = await geometry(page)
  await dialog.getByRole('button', { name: 'Guardar outfit', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Look com composição', exact: true })).toBeVisible()
  await expect(page.locator('.composition-preview')).toHaveCount(1)
  await page.reload()
  await page.getByRole('button', { name: 'Ver Look com composição', exact: true }).click()
  expect(await geometry(page)).toEqual(saved)
  await page.getByRole('dialog').getByLabel('Peça a ajustar', { exact: true }).selectOption('demo-tshirt')
  await page.getByRole('dialog').getByLabel('Posição vertical', { exact: true }).fill('1')
  await page.getByRole('button', { name: 'Cancelar', exact: true }).click()
  await page.getByRole('button', { name: 'Ver Look com composição', exact: true }).click()
  expect(await geometry(page)).toEqual(saved)
  expect(errors).toEqual([])
})

test('seleção preserva composição e backup restaura todos os ajustes', async ({ page }) => {
  const dialog = await newComposition(page)
  await dialog.getByLabel('Peça a ajustar', { exact: true }).selectOption('demo-tshirt')
  await dialog.getByLabel('Posição horizontal', { exact: true }).fill('17')
  await dialog.getByLabel('Posição vertical', { exact: true }).fill('23')
  const before = await geometry(page)
  await dialog.getByRole('checkbox', { name: 'Mala castanha', exact: true }).check()
  expect(await geometry(page)).toEqual(before)
  await dialog.getByRole('checkbox', { name: 'Jeans azuis', exact: true }).uncheck()
  expect(await geometry(page)).toEqual(before)
  await expect(dialog.locator('.composition-item[data-piece-id="demo-jeans"]')).toHaveCount(0)
  await expect(dialog.getByRole('button', { name: /Desfazer/ })).toBeDisabled()
  await dialog.getByRole('radio', { name: 'Areia', exact: true }).check()
  await dialog.getByRole('button', { name: 'Guardar outfit', exact: true }).click()
  await page.getByRole('button', { name: /Dados e etiquetas/ }).last().click()
  const downloadPromise = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Exportar backup', exact: true }).click()
  const backupPath = await (await downloadPromise).path()
  page.once('dialog', dialog => dialog.accept())
  await page.getByLabel('Ficheiro de backup').setInputFiles(backupPath!)
  await expect(page.getByRole('dialog').getByRole('status')).toContainText('concluída')
  await page.getByRole('button', { name: 'Fechar', exact: true }).click()
  await page.getByRole('button', { name: 'Ver Look com composição', exact: true }).click()
  expect(await geometry(page)).toEqual(before)
  await expect(page.getByLabel('Prancha do outfit')).toHaveClass(/composition-background-sand/)
  await expect(page.locator('.composition-item')).toHaveCount(3)
  await page.getByLabel('Prancha do outfit').scrollIntoViewIfNeeded()
  await page.screenshot({ path: test.info().outputPath('composition-editor.png') })
  expect(await page.getByRole('dialog').evaluate(element => element.scrollWidth <= element.clientWidth)).toBe(true)
})

test('arrasto por toque e cancelamento mantêm a prancha utilizável', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'mobile', 'Teste de gestos no projeto com suporte a toque.')
  const dialog = await newComposition(page)
  const move = dialog.getByRole('button', { name: 'Mover T-shirt branca', exact: true })
  await move.scrollIntoViewIfNeeded()
  const bounds = (await move.boundingBox())!, initial = await geometry(page)
  const session = await page.context().newCDPSession(page)
  const start = { x: bounds.x + bounds.width / 2, y: bounds.y + bounds.height / 2, id: 1 }
  await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [start] })
  await session.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ ...start, x: start.x + 20, y: start.y + 20 }] })
  await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  const moved = await geometry(page)
  expect(moved.x).toBeGreaterThan(initial.x)
  expect(moved.y).toBeGreaterThan(initial.y)
  const nextBounds = (await move.boundingBox())!, nextStart = { x: nextBounds.x + nextBounds.width / 2, y: nextBounds.y + nextBounds.height / 2, id: 1 }
  await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [nextStart] })
  await session.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ ...nextStart, x: nextStart.x + 15, y: nextStart.y + 15 }] })
  await session.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] })
  expect(await geometry(page)).toEqual(moved)
  await expect(dialog).toBeVisible()
  await session.detach()
})
