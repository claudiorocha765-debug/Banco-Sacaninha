# Caixa Pessoal: como colocar no ar

Este pacote é o aplicativo completo, com banco de dados e login. Cada pessoa cria a própria conta com e-mail e senha e só enxerga os próprios dados. Quem garante isso são as regras do banco (Row Level Security), não o navegador.

Arquivos:

| Arquivo | Para que serve |
|---|---|
| `index.html` | A página do aplicativo |
| `app.js` | Todo o funcionamento (telas, cálculos, login) |
| `config.js` | Onde você cola os dados do seu banco |
| `supabase-schema.sql` | Cria as tabelas e as regras de segurança |

Custo: os planos gratuitos do Supabase e do Netlify bastam para uso pessoal e para um grupo pequeno.

## 1. Criar o banco de dados (Supabase)

1. Crie uma conta em https://supabase.com e clique em **New project**. Escolha um nome, uma senha para o banco e a região **South America (São Paulo)**.
2. Quando o projeto estiver pronto, abra **SQL Editor > New query**, cole todo o conteúdo de `supabase-schema.sql` e clique em **Run**. A mensagem deve ser "Success".
3. Abra **Project Settings > API** e copie:
   - **Project URL**
   - a chave **anon public**
4. Abra `config.js` em qualquer editor de texto e cole os dois valores no lugar de `COLE_AQUI_...`. Nunca use a chave `service_role`.

## 2. Publicar o site (Netlify, sem programar)

1. Entre em https://app.netlify.com/drop.
2. Arraste a **pasta** com os quatro arquivos para a página.
3. O Netlify gera um endereço, por exemplo `https://caixa-pessoal-123.netlify.app`. Você pode trocar o nome em **Site configuration**.

Qualquer hospedagem de sites estáticos funciona: GitHub Pages, Vercel ou Cloudflare Pages.

## 3. Ligar o login ao endereço do site

No Supabase, abra **Authentication > URL Configuration**:

- **Site URL**: o endereço do seu site.
- **Redirect URLs**: adicione o mesmo endereço.

Sem isso, os links de confirmação de cadastro e de "esqueci a senha" levam para o lugar errado.

## 4. Convidar outras pessoas

Mande o endereço do site. Cada pessoa clica em **Criar uma conta**, confirma o e-mail e começa do zero ou com dados de exemplo.

## Bom saber

- **E-mails de confirmação:** o servidor de e-mail embutido no Supabase envia poucas mensagens por hora. Para mais pessoas, configure um serviço próprio (SMTP) em **Authentication > Emails**. Se preferir dispensar a confirmação, desligue **Confirm email** em **Authentication > Sign In / Providers**.
- **Backup:** em **Ajustes > Exportar backup**, cada pessoa baixa um arquivo com todos os seus dados. O mesmo arquivo pode ser importado de volta.
- **Esqueceu a senha:** a pessoa recebe um link por e-mail para criar uma nova. Os dados não se perdem.
- **Vários aparelhos:** os dados ficam no banco, então a mesma conta funciona no celular e no computador. Ao voltar para a aba, o app busca o que foi alterado no outro aparelho. Se dois aparelhos editarem o mesmo mês ao mesmo tempo, vale a última gravação.
- **Ver quem se cadastrou:** em **Authentication > Users** você vê as contas criadas. O conteúdo financeiro de cada pessoa fica na tabela `months`, e o painel do Supabase mostra tudo ao dono do projeto. Avise as pessoas que você, como administrador, tem esse acesso técnico.
