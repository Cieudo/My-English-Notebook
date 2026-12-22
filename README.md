# My English Notebook

Caderno digital de vocabulário em inglês, desenvolvido com HTML, CSS, JavaScript puro e Supabase.

## O que já está implementado
- Páginas de entrada, cadastro, dashboard e vocabulário.
- Autenticação com Supabase.
- Cadastro, edição, exclusão, pesquisa e filtro de palavras.
- Pronúncia pelo SpeechSynthesis do navegador.
- Alternância entre tema claro e escuro.
- Estrutura inicial para palavra do dia compartilhada.
- Estrutura de banco preparada para compartilhamento (fluxo de convite/aceitação será implementado na próxima etapa).

## Configuração
1. Crie um projeto em https://supabase.com/.
2. Abra o SQL Editor e execute todo o conteúdo de `database.sql`.
3. Em Project Settings > API, copie a Project URL e a chave pública anon/publishable.
4. Cole os valores em `js/supabase.js` nas constantes `SUPABASE_URL` e `SUPABASE_ANON_KEY`.
5. Configure a URL de redirecionamento de autenticação no Supabase para o endereço local ou publicado.
6. Para testar localmente, use um servidor estático, por exemplo a extensão Live Server do VS Code. Módulos JavaScript ES não devem ser abertos diretamente via `file://`.

## Palavra do dia
A tabela `daily_word_entries` guarda o conteúdo e `daily_words` associa uma palavra a uma data. Cadastre uma entrada e associe seu ID à data. Assim, os dois usuários veem a mesma palavra.

## Segurança e próximos passos
Este pacote é a primeira etapa funcional. Antes de usar em produção, implemente e teste o fluxo de compartilhamento com uma função segura no backend (por exemplo, Supabase Edge Function) para localizar destinatários sem expor e-mails de outras contas. A tela de compartilhamento está sinalizada, mas ainda não envia convites. Também será necessário implementar o recebimento/aceitação e a cópia da palavra para o vocabulário do destinatário.

Nunca coloque a chave `service_role` no frontend.
