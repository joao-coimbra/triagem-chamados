/**
 * Gera o PDF da parte teórica a partir de docs/parte-teorica.html.
 *
 *   node scripts/build-pdf.mjs
 *
 * O documento é gerado em duas passagens: a primeira descobre em que página
 * cada seção começou e a segunda recompõe o PDF com o sumário corrigido.
 *
 * As folhas pré-textuais são contadas, mas não numeradas. Como o Chromium não
 * executa lógica condicional no template de cabeçalho, a saída final combina as
 * páginas pré-textuais de uma versão sem cabeçalho com as páginas textuais de
 * uma versão numerada.
 */
import { execFileSync } from "node:child_process";
import { readFileSync, unlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { PDFDocument } from "pdf-lib";
import { chromium } from "playwright";

const SOURCE = resolve("docs/parte-teorica.html");
const OUTPUT = resolve("docs/Arquitetura-Triagem-Chamados.pdf");
const TEMP_NUMERADO = join(tmpdir(), "triagem-numerado.pdf");
const TEMP_LIMPO = join(tmpdir(), "triagem-limpo.pdf");
const TEMP_TEXTO = join(tmpdir(), "triagem-passagem.txt");

const PRIMEIRA_SECAO = "1 INTRODUÇÃO";

const headerTemplate = `
  <div style="width:100%;font-family:Arial,sans-serif;font-size:10pt;color:#000;padding:0 2cm 0 3cm;text-align:right;">
    <span class="pageNumber"></span>
  </div>
`;

async function render(html, path, { comCabecalho }) {
  const browser = await chromium.launch();
  const page = await browser.newPage();

  await page.goto(pathToFileURL(SOURCE).href, { waitUntil: "networkidle" });
  await page.setContent(html, { waitUntil: "networkidle" });
  await page.evaluate(() => {
    const base = document.createElement("base");
    base.href = ".";
    document.head.prepend(base);
  });
  await page.waitForTimeout(500);

  await page.pdf({
    path,
    format: "A4",
    printBackground: true,
    displayHeaderFooter: comCabecalho,
    margin: { top: "2cm", right: "2cm", bottom: "2cm", left: "3cm" },
    ...(comCabecalho ? { headerTemplate, footerTemplate: "<div></div>" } : {}),
  });

  await browser.close();
}

const chave = (texto) =>
  texto
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();

function paginasDe(pdf) {
  execFileSync("pdftotext", ["-layout", "-enc", "UTF-8", pdf, TEMP_TEXTO]);

  return readFileSync(TEMP_TEXTO, "utf8")
    .split("\f")
    .map((pagina) => pagina.split("\n").map(chave).filter(Boolean));
}

const original = readFileSync(SOURCE, "utf8");

console.log("  passagem 1: descobrindo as páginas");
await render(original, TEMP_NUMERADO, { comCabecalho: true });

const paginas = paginasDe(TEMP_NUMERADO);

function paginaDe(titulo) {
  const alvo = chave(titulo);

  for (let i = 0; i < paginas.length; i++) {
    if (paginas[i].some((linha) => linha === alvo)) {
      return i + 1;
    }
  }

  return null;
}

const primeiraNumerada = paginaDe(PRIMEIRA_SECAO);

if (!primeiraNumerada) {
  console.error(`Não encontrei "${PRIMEIRA_SECAO}" no documento.`);
  process.exit(1);
}

let html = original;
let resolvidos = 0;
let faltando = 0;

html = html.replace(
  /(<li[^>]*>\s*<span class="num">([^<]*)<\/span><span class="txt">([^<]+)<\/span><span class="pontos"><\/span><span>)(\d+)(<\/span>)/g,
  (match, prefixo, numero, texto, _antigo, sufixo) => {
    const busca = numero.trim() ? `${numero.trim()} ${texto}` : texto;
    const pagina = paginaDe(busca) ?? paginaDe(texto);

    if (pagina) {
      resolvidos++;
      return `${prefixo}${pagina}${sufixo}`;
    }

    faltando++;
    console.warn(`  não localizei no PDF: ${texto}`);
    return match;
  },
);

console.log("  passagem 2: gerando as duas versões");
await render(html, TEMP_NUMERADO, { comCabecalho: true });
await render(html, TEMP_LIMPO, { comCabecalho: false });

const numerado = await PDFDocument.load(readFileSync(TEMP_NUMERADO));
const limpo = await PDFDocument.load(readFileSync(TEMP_LIMPO));
const final = await PDFDocument.create();

const total = numerado.getPageCount();
const preTextuais = primeiraNumerada - 1;

const daVersaoLimpa = await final.copyPages(
  limpo,
  Array.from({ length: preTextuais }, (_, i) => i),
);
const daVersaoNumerada = await final.copyPages(
  numerado,
  Array.from({ length: total - preTextuais }, (_, i) => i + preTextuais),
);

for (const page of [...daVersaoLimpa, ...daVersaoNumerada]) {
  final.addPage(page);
}

final.setTitle("Triagem inteligente de chamados de suporte");
final.setAuthor("João Henrique Benatti Coimbra");
final.setSubject("Desenvolvimento de Aplicações e Automações com Low Code");
final.setLanguage("pt-BR");

writeFileSync(OUTPUT, await final.save());

for (const temp of [TEMP_NUMERADO, TEMP_LIMPO, TEMP_TEXTO]) {
  unlinkSync(temp);
}

console.log(
  `\n  ${resolvidos} entrada(s) do sumário numeradas${faltando ? `, ${faltando} sem correspondência` : ""}`,
);
console.log(`  ${preTextuais} folha(s) pré-textual(is) sem numeração`);
console.log(`  ${total} páginas no total`);
console.log(`\nPDF gerado: ${OUTPUT}`);
