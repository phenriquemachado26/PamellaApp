import {test,expect} from '@playwright/test';
test('estudo livre, correção, retomada, histórico e cobertura',async({page})=>{
 await page.goto('/');await page.getByRole('button',{name:'Explorar demonstração local'}).click();await expect(page.getByRole('heading',{name:'Olá, Pamella!'})).toBeVisible();
 await page.getByRole('button',{name:'Começar a estudar'}).click();await page.getByRole('button',{name:'Iniciar estudo livre'}).click();
 await expect(page.getByText('Questão 1 de 10')).toBeVisible();await page.locator('.option').first().click();await page.getByRole('button',{name:'Confirmar resposta'}).click();await expect(page.getByText(/Resposta correta!|Resposta incorreta\./)).toBeVisible();await expect(page.getByRole('button',{name:'Confirmar resposta'})).toHaveCount(0);
 await page.getByRole('button',{name:'Finalizar',exact:true}).click();await page.getByRole('button',{name:'Confirmar finalização'}).click();await expect(page.getByRole('heading',{name:'Resultado da sessão'})).toBeVisible();
 await page.getByRole('button',{name:'Voltar ao início'}).click();await page.getByRole('button',{name:/Simulado de concurso/}).click();await expect(page.getByText('Banco insuficiente', {exact:false})).toBeVisible();await expect(page.getByRole('button',{name:'Iniciar simulado de concurso'})).toBeDisabled();await page.reload();await expect(page.getByRole('heading',{name:'Olá, Pamella!'})).toBeVisible();await page.getByRole('button',{name:'Ver histórico'}).click();await expect(page.getByRole('button',{name:/Estudo livre/})).toBeVisible();
});
test('layout móvel e alternância de tema',async({page})=>{
 await page.setViewportSize({width:390,height:844});await page.goto('/');await page.getByRole('button',{name:'Explorar demonstração local'}).click();await expect(page.getByRole('navigation',{name:'Navegação móvel'})).toBeVisible();await page.getByRole('navigation',{name:'Navegação móvel'}).getByRole('button',{name:'Perfil'}).click();await page.getByLabel('Tema').selectOption('dark');await expect(page.locator('html')).toHaveAttribute('data-theme','dark');
});
