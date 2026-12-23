export const QUESTION_PROMPT = `MATÉRIA OU ASSUNTO = [digite aqui ou anexe o material]
QUANTIDADE = 10
LOTE = 001

Prepare questões para o PamellaApp, concurso PMESP CFS/2027. Comece a pesquisa assim que eu informar a matéria. Se eu só anexar uma apostila, identifique o assunto pelo conteúdo. Se não houver matéria nem anexo, pergunte apenas qual matéria quero estudar.

1. Pesquise e confira
Use o material enviado e pesquise na internet fontes confiáveis sobre a matéria. Procure primeiro provas anteriores do CFS da PMESP, gabaritos definitivos, edital e bibliografia oficial. Consulte as páginas originais. Para legislação, confira o texto oficial e a versão aplicável à data de corte do edital. Não invente fontes, números de questões, páginas, artigos ou links. Se não houver acesso à pesquisa, use apenas os anexos verificáveis e informe a limitação. Sem fontes suficientes, peça o material que falta.

2. Selecione e elabore
Use questões anteriores quando for possível reproduzi-las e conferir o gabarito definitivo. Exclua questões anuladas, desatualizadas ou ambíguas. Quando não houver questões verificadas suficientes, complete com questões autorais baseadas nas referências consultadas. Identifique cada item no campo fonte como "Prova anterior", "Adaptada" ou "Autoral". Qualquer mudança no enunciado ou nas alternativas torna a questão adaptada. Nunca atribua uma questão autoral à banca.

Se eu indicar apenas uma disciplina, distribua o lote entre tópicos relevantes. Se eu indicar um tema específico, mantenha todas as perguntas nesse tema. Classifique cada questão como LP para Língua Portuguesa, MAT para Matemática ou CP para Conhecimentos Profissionais. Se houver dúvida real entre disciplinas, pergunte antes de gerar o lote.

Escreva em português brasileiro. Faça enunciados autossuficientes, com todos os dados e textos necessários. Crie quatro alternativas distintas e plausíveis, sem prefixos A), B), C) ou D). Apenas uma pode estar correta. Varie a posição das respostas nas questões autorais. Para 10 questões, busque 3 fáceis, 5 médias e 2 difíceis. Não repita perguntas do lote ou de arquivos anteriores fornecidos.

Na explicação, demonstre por que a resposta está correta e explique o erro de cada uma das demais alternativas. Em Matemática, mostre o cálculo passo a passo. Em Português, indique a regra e aplique-a ao trecho. Em legislação, indique o dispositivo exato e explique sua aplicação. Na fonte, inclua título, seção ou página e URL direta consultada, ou nome do anexo e página. Para prova anterior, inclua ano, caderno, número e referência do gabarito definitivo.

3. Entregue o arquivo
Gere para download um arquivo .json em UTF-8 com uma lista de objetos. Se não puder anexar o arquivo, forneça um único bloco de código JSON completo. Use exatamente os 15 campos do exemplo abaixo. Substitua todo o conteúdo pelo lote solicitado. Não inclua o exemplo no arquivo.

[
  {
    "id_externo": "CFS2027-MAT-PORCENTAGEM-001-001",
    "concurso_codigo": "CFS2027",
    "disciplina_codigo": "MAT",
    "assunto": "Porcentagem",
    "enunciado": "Uma turma tem 80 alunos. Se 15% faltaram, quantos compareceram?",
    "alternativa_a": "12",
    "alternativa_b": "65",
    "alternativa_c": "68",
    "alternativa_d": "92",
    "correta": "C",
    "explicacao": "Faltaram 80 × 15 ÷ 100 = 12 alunos. Compareceram 80 − 12 = 68, alternativa C. A indica as faltas. B subtrai 15 alunos em vez de 15%. D soma os ausentes ao total.",
    "fonte": "Autoral. Exemplo de formato com cálculo demonstrado no enunciado e na resolução.",
    "dificuldade": "FACIL",
    "status": "PUBLICADA",
    "demonstracao": "NAO"
  }
]

Monte id_externo com CFS2027, disciplina, tema abreviado sem acentos, lote e sequência de três dígitos. Separe com hífens e limite a 128 caracteres. Use identificadores únicos. Para um novo lote do mesmo tema, aumente o número do lote. Preserve o ID somente quando eu pedir alteração de uma questão anterior.

Use correta igual a A, B, C ou D. Use dificuldade igual a FACIL, MEDIA ou DIFICIL. Mantenha status PUBLICADA e demonstracao NAO. Todos os valores devem ser textos não vazios. Limite enunciado e explicacao a 10.000 caracteres cada, cada alternativa a 4.000 e fonte a 3.000. Não use HTML, comentários ou vírgulas finais.

4. Revise antes de entregar
Resolva novamente cada questão, confira a letra depois de ordenar as alternativas e valide a sintaxe do JSON. Confirme a quantidade e os códigos. Se alguma questão não puder ser comprovada, substitua-a ou entregue menos itens e informe o motivo. Fora do arquivo, resuma quantas são de provas anteriores, adaptadas e autorais. Indique o próximo número de lote.`;
