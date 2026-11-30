# FK Gestão 1.0 — base inicial

## Publicação
1. Suba index.html, style.css, app.js, config.js, schema.sql e README.md na raiz do repositório privado Gestao. Não altere Pedidos ainda.
2. No Supabase, em SQL Editor, execute schema.sql uma única vez em um projeto novo, sem tabelas conflitantes. Se houver tabelas existentes, revise antes. O script cria a FK Variedades e políticas de acesso por estabelecimento.
3. Em Authentication > Users, crie um usuário administrativo (e-mail e senha forte). Desative cadastro público nas configurações de Auth. Copie o UUID do usuário. Execute o comando comentado ao final do schema.sql, substituindo UUID_DO_USUARIO. Não publique a senha.
4. Em config.js, informe a URL HTTPS do projeto e a chave publishable (ou anon). Nunca use service_role, secret ou senha de banco no navegador/GitHub.
5. Publique o frontend em hospedagem estática compatível com uso comercial, por exemplo Cloudflare Pages, conectando o repositório privado. Não há etapa de build. Diretório de saída: raiz. O SQL pode ficar fora dos arquivos publicados se configurar um diretório exclusivo de frontend. A proteção real é no banco, não no endereço do painel.
6. Abra o painel, faça login e teste o estoque com dados fictícios antes de usar dados reais. A sessão é mantida apenas em memória; atualizar a página exige novo login.

## Funcionalidades desta versão
Login real após configuração; isolamento de dados por estabelecimento; cadastro manual de pedidos, confirmação manual de pagamento, cadastro de ingredientes, movimentação atômica com bloqueio de saldo negativo, custo médio ponderado quando informado o custo da entrada, fichas técnicas e margem estimada, registro manual de compras. Unidades base: gramas, mililitros e unidades. Exemplo: pacote de 5 kg por R$ 30 = entrada 5000 g a R$ 0,006/g.

## Limitações
Não há integração com Pedidos, notificação em tempo real, baixa automática por receita, upload ou IA de notas, integração fiscal, controle de lotes, autenticação multifator, perfis de funcionário separados ou auditoria completa. Os membros vinculados têm os mesmos poderes. Compras e estoque são lançados separadamente. Não processa pagamentos online. Não há dados fictícios pré-carregados. Não foi testado contra um projeto Supabase real; valide permissões (inclusive acesso anônimo e entre lojas), cálculos, concorrência e fluxos antes da produção. SDK externo fixado em versão, revisar atualizações antes da publicação.
