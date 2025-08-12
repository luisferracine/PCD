import express from "express";
import { PrismaClient } from "@prisma/client";

const app = express();
const prisma = new PrismaClient();

app.use(express.json());

/** 1) Listar tipos com seus subtipos */
app.get("/tipos", async (_req, res) => {
  const tipos = await prisma.tipoDeficiencia.findMany({
    orderBy: { id: "asc" },
    include: { subtipos: { orderBy: { id: "asc" } } },
  });
  res.json(tipos);
});

/** 2) Listar barreiras */
app.get("/barreiras", async (_req, res) => {
  const barreiras = await prisma.barreira.findMany({ orderBy: { id: "asc" } });
  res.json(barreiras);
});

/** 3) Listar acessibilidades */
app.get("/acessibilidades", async (_req, res) => {
  const acess = await prisma.acessibilidade.findMany({
    orderBy: { id: "asc" },
  });
  res.json(acess);
});

/** 4) Obter um subtipo com suas barreiras e as acessibilidades de cada barreira */
app.get("/subtipos/:id", async (req, res) => {
  const id = Number(req.params.id);
  const subtipo = await prisma.subtipoDeficiencia.findUnique({
    where: { id },
    include: {
      tipo: true,
      barreiras: {
        include: {
          barreira: {
            include: {
              acessibilidades: {
                include: { acessibilidade: true },
                orderBy: { acessibilidadeId: "asc" },
              },
            },
          },
        },
        orderBy: { barreiraId: "asc" },
      },
    },
  });

  if (!subtipo)
    return res.status(404).json({ error: "Subtipo não encontrado" });

  // opcional: “achatar” a resposta para facilitar a leitura no front
  const barreiras = subtipo.barreiras.map((sb) => ({
    id: sb.barreira.id,
    descricao: sb.barreira.descricao,
    acessibilidades: sb.barreira.acessibilidades.map((ba) => ({
      id: ba.acessibilidade.id,
      descricao: ba.acessibilidade.descricao,
    })),
  }));

  res.json({
    id: subtipo.id,
    nome: subtipo.nome,
    tipo: { id: subtipo.tipo.id, nome: subtipo.tipo.nome },
    barreiras,
  });
});

/** 5) Vincular barreiras a um subtipo (N:N) */
app.post("/subtipos/:id/barreiras", async (req, res) => {
  const subtipoId = Number(req.params.id);
  const { barreiraIds } = req.body as { barreiraIds: number[] };

  if (!Array.isArray(barreiraIds) || barreiraIds.length === 0) {
    return res
      .status(400)
      .json({ error: "barreiraIds deve ser um array com pelo menos 1 id" });
  }

  // valida existência
  const subtipo = await prisma.subtipoDeficiencia.findUnique({
    where: { id: subtipoId },
  });
  if (!subtipo)
    return res.status(404).json({ error: "Subtipo não encontrado" });

  await prisma.subtipoBarreira.createMany({
    data: barreiraIds.map((barreiraId) => ({ subtipoId, barreiraId })),
    skipDuplicates: true,
  });

  res.json({ ok: true });
});

/** 6) Vincular acessibilidades a uma barreira (N:N) */
app.post("/barreiras/:id/acessibilidades", async (req, res) => {
  const barreiraId = Number(req.params.id);
  const { acessibilidadeIds } = req.body as { acessibilidadeIds: number[] };

  if (!Array.isArray(acessibilidadeIds) || acessibilidadeIds.length === 0) {
    return res
      .status(400)
      .json({
        error: "acessibilidadeIds deve ser um array com pelo menos 1 id",
      });
  }

  const barreira = await prisma.barreira.findUnique({
    where: { id: barreiraId },
  });
  if (!barreira)
    return res.status(404).json({ error: "Barreira não encontrada" });

  await prisma.barreiraAcessibilidade.createMany({
    data: acessibilidadeIds.map((acessibilidadeId) => ({
      barreiraId,
      acessibilidadeId,
    })),
    skipDuplicates: true,
  });

  res.json({ ok: true });
});

/** middleware básico de erro */
app.use((err: any, _req: any, res: any, _next: any) => {
  console.error(err);
  res.status(500).json({ error: "Erro interno" });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () =>
  console.log(`API Etapa 1 rodando em http://localhost:${PORT}`)
);
