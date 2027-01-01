import {test,expect} from '@playwright/test';

test('NBL Books shelf, four sections, local cart and reader work on desktop and mobile',async({page})=>{
 await page.goto('/books.html');
 await expect(page.locator('.book-nav a')).toHaveCount(4);
 await expect(page.locator('#book-shelf article')).toHaveCount(4);
 for(const cover of await page.locator('.shelf-cover').all()){
  await cover.scrollIntoViewIfNeeded();
  await expect.poll(()=>cover.evaluate(e=>e.complete&&e.naturalWidth>0)).toBe(true);
 }
 await page.locator('#book-search').fill('people zoo');
 await expect(page.locator('#book-shelf article:visible')).toHaveCount(1);
 await page.locator('#book-search').fill('');
 await expect(page.locator('#book-shelf article:visible')).toHaveCount(4);
 await page.locator('.formats summary').first().click();
 await page.locator('.add-cart').first().click();
 await expect(page.locator('#cart-count')).toHaveText('(1)');
 await expect(page.locator('#cart-list a')).toHaveAttribute('href','https://books.newbeansland.org/b/jIEUZ');
 await page.reload();
 await expect(page.locator('#cart-count')).toHaveText('(1)');
 await page.locator('#cart-list button').click();
 await expect(page.locator('#cart-count')).toHaveText('(0)');
 await expect(page.locator('#create a[href="/book-creator.html"]')).toBeVisible();
 await expect(page.locator('#library a[href="/reader.html"]')).toBeVisible();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 await page.locator('.feature a.btn').click();
 await expect(page.locator('h1')).toHaveText('The Ethical Robotics Framework');
 await expect(page.locator('.reading-section')).toHaveCount(4);
 await expect(page.locator('.reader-cover')).toBeVisible();
 await expect.poll(()=>page.locator('.reader-cover').evaluate(e=>e.complete&&e.naturalWidth>0)).toBe(true);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});
