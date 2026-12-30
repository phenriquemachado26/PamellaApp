import {test,expect} from '@playwright/test';
test('estudo livre: correção imediata, perguntas respondidas ficam ocultas e sessão não finaliza manualmente',async({page})=>{
 await page.goto('/');await page.getByRole('button',{name:'Explorar demonstração local'}).click();await expect(page.getByRole('heading',{name:'Olá, Pamella!'})).toBeVisible();
 await page.getByRole('button',{name:'Começar a estudar'}).click();
 await expect(page.getByText('Questão 1 de 10')).toBeVisible();await page.locator('.option').first().click();await page.getByRole('button',{name:'Confirmar resposta'}).click();await expect(page.getByText(/Resposta correta\.|Resposta incorreta\./)).toBeVisible();await expect(page.getByRole('button',{name:'Confirmar resposta'})).toHaveCount(0);
 await expect(page.getByRole('button',{name:'Finalizar',exact:true})).toHaveCount(0);
 await page.getByRole('button',{name:'Próxima'}).click();await expect(page.getByText('Questão 2 de 10')).toBeVisible();
 await page.getByRole('button',{name:'Sair',exact:true}).click();await expect(page.getByRole('heading',{name:'Sair da sessão?'})).toBeVisible();await expect(page.getByRole('button',{name:'Finalizar agora'})).toHaveCount(0);await page.getByRole('button',{name:'Continuar depois'}).click();
 await expect(page.getByRole('heading',{name:'Olá, Pamella!'})).toBeVisible();
 await page.getByRole('button',{name:'Continuar estudo'}).click();await expect(page.getByText('Questão 2 de 10')).toBeVisible();
});
test('estudo livre permite marcar responder depois e seguir sem confirmar',async({page})=>{
 await page.goto('/');await page.getByRole('button',{name:'Explorar demonstração local'}).click();
 await page.getByRole('button',{name:'Começar a estudar'}).click();
 await expect(page.getByText('Questão 1 de 10')).toBeVisible();
 await expect(page.getByRole('button',{name:'Próxima'})).toBeDisabled();
 await page.getByRole('button',{name:'Responder depois'}).click();
 await expect(page.getByRole('button',{name:'Marcada para responder depois'})).toBeVisible();
 await expect(page.getByRole('button',{name:'Próxima'})).toBeEnabled();
 await page.getByRole('button',{name:'Próxima'}).click();await expect(page.getByText('Questão 2 de 10')).toBeVisible();
});
test('estudo livre reinicia automaticamente ao esgotar o banco, sem precisar finalizar',async({page})=>{
 await page.goto('/');await page.getByRole('button',{name:'Explorar demonstração local'}).click();
 await page.getByRole('button',{name:'Começar a estudar'}).click();
 for(let i=0;i<10;i++){
  await expect(page.getByText('Questão '+(i+1)+' de 10')).toBeVisible();
  await page.locator('.option').first().click();await page.getByRole('button',{name:'Confirmar resposta'}).click();
  if(i<9)await page.getByRole('button',{name:'Próxima'}).click();
 }
 await expect(page.getByText('Questão 1 de 10')).toBeVisible();
});
test('simulado demonstrativo: finalização manual e histórico',async({page})=>{
 await page.goto('/');await page.getByRole('button',{name:'Explorar demonstração local'}).click();await expect(page.getByRole('heading',{name:'Olá, Pamella!'})).toBeVisible();
 await page.getByRole('button',{name:/Simulado de concurso/}).click();await page.getByRole('button',{name:'Simulado demonstrativo'}).click();await page.getByRole('button',{name:/Iniciar simulado demonstrativo/}).click();
 await expect(page.getByText('Questão 1 de 10')).toBeVisible();await page.locator('.option').first().click();
 await page.getByRole('button',{name:'Finalizar',exact:true}).click();await page.getByRole('button',{name:'Confirmar finalização'}).click();await expect(page.getByRole('heading',{name:'Resultado da sessão'})).toBeVisible();
 await page.getByRole('button',{name:'Voltar ao início'}).click();await page.getByRole('button',{name:/Simulado de concurso/}).click();await expect(page.getByText('Banco insuficiente', {exact:false})).toBeVisible();await expect(page.getByRole('button',{name:'Iniciar simulado de concurso'})).toBeDisabled();await page.reload();await expect(page.getByRole('heading',{name:'Olá, Pamella!'})).toBeVisible();await page.getByRole('button',{name:'Ver histórico'}).click();await expect(page.getByRole('button',{name:/Simulado demonstrativo/})).toBeVisible();
});
test('layout móvel e alternância de tema',async({page})=>{
 await page.setViewportSize({width:390,height:844});await page.goto('/');await page.getByRole('button',{name:'Explorar demonstração local'}).click();await expect(page.getByRole('navigation',{name:'Navegação móvel'})).toBeVisible();await page.getByRole('navigation',{name:'Navegação móvel'}).getByRole('button',{name:'Perfil'}).click();await page.getByLabel('Tema').selectOption('dark');await expect(page.locator('html')).toHaveAttribute('data-theme','dark');
});
