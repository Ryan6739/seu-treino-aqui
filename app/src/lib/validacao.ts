import { z } from "zod";

export const cadastroSchema = z
  .object({
    username: z
      .string()
      .trim()
      .min(3, "Use pelo menos 3 caracteres")
      .max(30, "Use no máximo 30 caracteres")
      .regex(/^[a-zA-Z0-9_.]+$/, "Use apenas letras, números, ponto ou underline"),
    senha: z.string().min(8, "A senha deve ter no mínimo 8 caracteres").max(200),
    confirmarSenha: z.string(),
    tipo: z.enum(["PERSONAL", "ALUNO"], { error: "Escolha o tipo de conta" }),
  })
  .refine((dados) => dados.senha === dados.confirmarSenha, {
    message: "As senhas não conferem",
    path: ["confirmarSenha"],
  });

export const loginSchema = z.object({
  username: z.string().trim().min(1).max(30),
  senha: z.string().min(1).max(200),
});

export const diaSemanaSchema = z.coerce.number().int().min(1).max(7);
