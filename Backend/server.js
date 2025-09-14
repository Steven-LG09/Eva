import express from "express";
import cors from "cors";
import admin from "firebase-admin";
import dotenv from "dotenv";
import jwt from "jsonwebtoken";
import ImageKit from "imagekit";
import multer from "multer";
import createDOMPurify from "dompurify";
import bodyParser from "body-parser";
import {
  JSDOM
} from "jsdom";

dotenv.config();

const app = express();
app.use(cors());
app.use(express.json());
app.use(bodyParser.json());
app.use(sanitizeMiddleware);


const PORT = 3000;
const window = new JSDOM("").window;
const DOMPurify = createDOMPurify(window);

admin.initializeApp({
  credential: admin.credential.cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT))
});

const db = admin.firestore();

const upload = multer({
  storage: multer.memoryStorage()
});

const imagekit = new ImageKit({
  publicKey: process.env.PUBLIC_KEY,
  privateKey: process.env.PRIVATE_KEY,
  urlEndpoint: process.env.URL_ENDPOINT,
});

function sanitizeValue(value) {
  if (typeof value === "string") {
    return DOMPurify.sanitize(value);
  } else if (Array.isArray(value)) {
    return value.map(sanitizeValue);
  } else if (typeof value === "object" && value !== null) {
    return sanitizeObject(value);
  }
  return value;
}

export function sanitizeObject(obj) {
  for (const key of Object.keys(obj)) {
    obj[key] = sanitizeValue(obj[key]); // ✅ mutamos en sitio
  }
  return obj;
}

// Middleware global
export function sanitizeMiddleware(req, res, next) {
  if (req.body) sanitizeObject(req.body);
  if (req.query) sanitizeObject(req.query);
  if (req.params) sanitizeObject(req.params);
  next();
}

function calculo(evaluacion, resultado) {
  if (!resultado.preguntas || !evaluacion.preguntas) {
    return res.status(400).json({
      error: "Datos incompletos en resultado o evaluación"
    });
  }

  const preguntasResultado = resultado.preguntas;
  const preguntasEvaluacion = evaluacion.preguntas;

  let correctas = 0;
  let preguntasCorrectas = 0;

  const tiposManual = ["audio-video", "canva", "respuesta-corta"];

  // Total de preguntas (todas, incluidas manuales)
  const totalPreguntas = preguntasEvaluacion.length;

  // 🔥 Valor de cada pregunta (nota sobre 5)
  const valorPorPregunta = 5 / totalPreguntas;

  let manual = false;

  const calificacion = preguntasResultado.map((preg, index) => {
    const evalPreg = preguntasEvaluacion[index];
    let esCorrecta = false;
    let respuestaCorrecta = null;
    let respuestaEstudiante = null;
    let detallePregunta = {};

    if (tiposManual.includes(evalPreg.tipo)) {
      manual = true;
      detallePregunta = {
        enunciado: evalPreg.contenido?.enunciado,
        tipo: "manual",
        respuestaCorrecta: "Calificación pendiente",
        respuestaEstudiante: preg.respuesta || "—"
      };
    } else {
      switch (evalPreg.tipo) {
        case "seleccion-multiple": {
          respuestaCorrecta = evalPreg.contenido?.correcta;
          respuestaEstudiante = preg.respuesta?.index;
          esCorrecta = respuestaCorrecta === respuestaEstudiante;

          if (esCorrecta) {
            correctas += valorPorPregunta;
            preguntasCorrectas++;
          }

          // 🔤 función para convertir índice en letra
          const toLetter = (i) => i != null ? String.fromCharCode(97 + i) : null;

          detallePregunta = {
            enunciado: evalPreg.contenido?.enunciado,
            respuestaEstudiante: toLetter(respuestaEstudiante),
            respuestaCorrecta: toLetter(respuestaCorrecta),
            esCorrecta,
            puntos: esCorrecta ? valorPorPregunta.toFixed(2) : 0,
            tipo: evalPreg.tipo,
            automatico: !tiposManual.includes(evalPreg.tipo)
          };
          break;
        }

        case "arrastrar-y-soltar": {
          const itemsEval = evalPreg.contenido?.items || [];
          const categoriasEst = preg.categorias || [];

          let correctosArrastrar = 0;

          // 🔥 Arreglo con detalle por ítem
          const detalleItems = itemsEval.map(itemEval => {
            const categoriaEst = categoriasEst.find(cat =>
              cat.items.some(it => it.texto === itemEval.texto)
            );

            const respuestaEst = categoriaEst ?
              `${itemEval.texto} → ${categoriaEst.texto}` :
              `${itemEval.texto} → (sin respuesta)`;

            const esCorrecto = categoriaEst && categoriaEst.texto === itemEval.categoriaCorrecta;
            if (esCorrecto) correctosArrastrar++;

            return {
              item: itemEval.texto,
              respuestaCorrecta: `${itemEval.texto} → ${itemEval.categoriaCorrecta}`,
              respuestaEstudiante: respuestaEst,
              esCorrecta: esCorrecto
            };
          });

          const totalItems = itemsEval.length;
          const valorPorItem = 1 / totalItems;

          const puntosRelativos = correctosArrastrar * valorPorItem;
          const puntos = puntosRelativos * valorPorPregunta;

          correctas += puntos;

          esCorrecta = (correctosArrastrar === totalItems);

          if (esCorrecta) {
            preguntasCorrectas++;
          }

          detallePregunta = {
            enunciado: evalPreg.contenido?.enunciado,
            totalItems,
            correctosArrastrar,
            puntosObtenidos: puntos.toFixed(2),
            esCorrecta,
            tipo: evalPreg.tipo,
            automatico: !tiposManual.includes(evalPreg.tipo),
            detalle: detalleItems // 👈 ahora tienes el detalle por ítem
          };
          break;
        }

        case "completar-espacios": {
          const respuestasCorrectas = evalPreg.contenido?.respuestas || [];
          const respuestasEstudiante = preg.respuestas || [];
          const totalEspacios = respuestasCorrectas.length;

          let puntosRelativos = 0; // valor 0–1 relativo
          const valorPorItem = 1 / totalEspacios;

          const detalleInputs = respuestasCorrectas.map((respCorrecta, i) => {
            const respEst = respuestasEstudiante[i] || "";
            const esCorrecta = respCorrecta.toLowerCase().trim() === respEst.toLowerCase().trim();
            if (esCorrecta) puntosRelativos += valorPorItem;

            return {
              input: i + 1,
              respuestaCorrecta: respCorrecta,
              respuestaEstudiante: respEst,
              esCorrecta
            };
          });

          // ✅ Escalar los puntos relativos al valor de la pregunta en la escala de 5
          const puntos = puntosRelativos * valorPorPregunta;

          correctas += puntos;

          if (puntosRelativos === 1) {
            preguntasCorrectas++;
          }

          detallePregunta = {
            enunciado: evalPreg.contenido?.enunciado,
            tipo: evalPreg.tipo,
            puntosObtenidos: puntos.toFixed(2), // ya en la escala de 5
            valorPorPregunta,
            detalle: detalleInputs,
            tipo: evalPreg.tipo,
            automatico: !tiposManual.includes(evalPreg.tipo)
          };
          break;
        }

        case "emparejamiento": {
          const paresCorrectos = evalPreg.contenido?.pares || [];
          const conexionesEst = preg.conexiones || [];

          let aciertos = 0;

          conexionesEst.forEach(cnx => {
            const match = paresCorrectos.find(
              p => p.izquierda === cnx.izquierda && p.derecha === cnx.derecha
            );
            if (match) aciertos++;
          });

          const valorPorPar = 1 / paresCorrectos.length;
          const puntosRelativos = aciertos * valorPorPar; // 0–1 relativo a esta pregunta

          // ✅ Escalar a la nota sobre 5
          const puntos = puntosRelativos * valorPorPregunta;

          correctas += puntos;

          if (aciertos === paresCorrectos.length) {
            preguntasCorrectas++;
          }

          detallePregunta = {
            enunciado: evalPreg.contenido?.enunciado,
            // 🔹 Convertimos los objetos a texto legible
            respuestaEstudiante: conexionesEst
              .map(cnx => `${cnx.izquierda} → ${cnx.derecha}`)
              .join(", "),
            respuestaCorrecta: paresCorrectos
              .map(p => `${p.izquierda} → ${p.derecha}`)
              .join(", "),
            aciertos,
            totalPares: paresCorrectos.length,
            puntosObtenidos: puntos.toFixed(2), // ya en escala de 5
            valorPorPregunta,
            esCorrecta: aciertos === paresCorrectos.length,
            tipo: evalPreg.tipo,
            automatico: !tiposManual.includes(evalPreg.tipo)
          };
          break;
        }

        case "imagen_interactiva": {
          const zonasCorrectas = evalPreg.contenido.zonas.map(z => z.nombre);
          const zonasEstudiante = preg.zonas.map(z => z.nombre);

          let aciertos = 0;
          zonasCorrectas.forEach(nombreCorrecto => {
            if (zonasEstudiante.includes(nombreCorrecto)) {
              aciertos++;
            }
          });

          // proporción de aciertos en esta pregunta (0–1)
          const puntosRelativos = aciertos / zonasCorrectas.length;

          // ✅ escalar a la nota sobre 5
          const puntos = puntosRelativos * valorPorPregunta;

          correctas += puntos;

          if (aciertos === zonasCorrectas.length) {
            preguntasCorrectas++;
          }

          detallePregunta = {
            enunciado: evalPreg.contenido?.enunciado,
            respuestaCorrecta: zonasCorrectas,
            respuestaEstudiante: zonasEstudiante,
            aciertos,
            totalZonas: zonasCorrectas.length,
            puntosObtenidos: puntos.toFixed(2), // ya escalado a la nota final
            valorPorPregunta,
            esCorrecta: aciertos === zonasCorrectas.length,
            tipo: evalPreg.tipo,
            automatico: !tiposManual.includes(evalPreg.tipo)
          };
          break;
        }


        default: {
          detallePregunta = {
            enunciado: evalPreg.contenido?.enunciado,
            mensaje: "⚠️ Tipo de pregunta no soportado aún"
          };
        }
      }

    }


    return detallePregunta;
  });

  const preguntasAuto = preguntasEvaluacion.filter(
    (p) => !tiposManual.includes(p.tipo)
  );

  const totalPreguntas2 = preguntasAuto.length;
  const notaFinal = correctas.toFixed(2);
  const porcentaje = ((correctas / totalPreguntas2) * 100).toFixed(2);

  // 1️⃣ Convertir tiempo de la evaluación a segundos
  const tiempoEvaluacionSegundos = evaluacion.time * 60;

  // 2️⃣ Convertir resultado.time ("mm:ss") a segundos
  const partes = resultado.time.split(':'); // ["25", "12"]
  const minutos = parseInt(partes[0], 10);
  const segundos = parseInt(partes[1], 10);
  const tiempoResultadoSegundos = minutos * 60 + segundos;

  // 3️⃣ Calcular el tiempo que demoró el estudiante
  const tiempoDemorado = tiempoEvaluacionSegundos - tiempoResultadoSegundos;

  return ({
    titulo: evaluacion.titulo,
    estudiante: resultado.nombre,
    totalPreguntas2,
    preguntasCorrectas,
    correctas,
    notaFinal,
    manual,
    porcentaje,
    detalle: calificacion,
    tiempoDemorado,
  });
};

// Middleware to protect routes
function verifyMyToken(req, res, next) {
  const authHeader = req.headers.authorization;
  const token = authHeader?.split(" ")[1];
  if (!token) return res.status(401).json({
    error: "No token"
  });

  jwt.verify(token, process.env.JWT_SECRET, (err, decoded) => {
    if (err) return res.status(403).json({
      error: "Invalid token"
    });
    req.user = decoded;
    next();
  });
}

app.get('/', (req, res) => {
  res.send('Hey you!');
});


app.get("/protected", verifyMyToken, (req, res) => {
  res.json({
    message: "Protected route",
    user: req.user
  });
});

// Login endpoint (Email/Password)
app.post("/login", async (req, res) => {
  const {
    email,
    password
  } = sanitizeObject(req.body);

  try {
    // 1. Intentar con Firebase Auth
    const fetch = (await import("node-fetch")).default;
    const resp = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${process.env.FIREBASE_API_KEY}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          email,
          password,
          returnSecureToken: true,
        }),
      }
    );

    const data = await resp.json();

    if (!data.error) {
      // ✅ Usuario de Firebase (admin)
      const decoded = await admin.auth().verifyIdToken(data.idToken);

      const myToken = jwt.sign({
          uid: decoded.uid,
          email: decoded.email,
          role: "admin",
        },
        process.env.JWT_SECRET, {
          expiresIn: "1h"
        }
      );

      return res.json({
        token: myToken,
        user: {
          email: decoded.email,
          role: "admin"
        },
      });
    }

    // 2. Si Firebase falla → buscar en Firestore (estudiantes)
    const userRef = db.collection(process.env.COLLECTION_NAME3).doc(email);
    const doc = await userRef.get();

    if (!doc.exists) {
      return res.status(401).json({
        error: "Usuario no encontrado"
      });
    }

    const userData = doc.data();

    if (userData.password !== password) {
      return res.status(401).json({
        error: "Contraseña incorrecta"
      });
    }

    // ✅ Usuario estudiante
    const myToken = jwt.sign({
        uid: email,
        role: "student",
      },
      process.env.JWT_SECRET, {
        expiresIn: "2h"
      }
    );

    return res.json({
      token: myToken,
      user: {
        username: userData.username,
        role: "student"
      },
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({
      error: "There's a problem today"
    });
  }
});

app.post("/evaluacion/:titulo/iniciar", verifyMyToken, async (req, res) => {
  try {
    const {
      titulo
    } = req.params;
    const estudianteId = req.user.uid;

    const startTime = Date.now();

    await db.collection(process.env.COLLECTION_NAME4)
      .doc(`${titulo}_${estudianteId}`)
      .set({
        titulo,
        estudianteId,
        startTime,
      });

    res.json({
      startTime
    });
  } catch (error) {
    console.error("Error iniciando evaluación:", error);
    res.status(500).json({
      error: "Error iniciando evaluación"
    });
  }
});

// 🚀 Endpoint para consultar sesión activa (calcular tiempo restante)
app.get("/evaluacion/:titulo/sesion", verifyMyToken, async (req, res) => {
  try {
    const {
      titulo
    } = req.params;
    const estudianteId = req.user.uid;

    const doc = await db.collection(process.env.COLLECTION_NAME4)
      .doc(`${titulo}_${estudianteId}`)
      .get();

    if (!doc.exists) {
      return res.status(404).json({
        error: "No hay sesión iniciada"
      });
    }

    const data = doc.data();
    res.json(data);
  } catch (error) {
    console.error("Error consultando sesión:", error);
    res.status(500).json({
      error: "Error consultando sesión"
    });
  }
});

app.delete("/evaluacion/:titulo/finalizar", verifyMyToken, async (req, res) => {
  try {
    const {
      titulo
    } = req.params;
    const estudianteId = req.user.uid;

    const sessionRef = db.collection(process.env.COLLECTION_NAME4)
      .doc(`${titulo}_${estudianteId}`);

    await sessionRef.delete();

    res.json({
      message: "Sesión eliminada correctamente"
    });
  } catch (error) {
    console.error("Error eliminando sesión:", error);
    res.status(500).json({
      error: "Error eliminando sesión"
    });
  }
});

app.post('/createEva',verifyMyToken, async (req, res) => {
  try {
    const {
      titulo,
      time,
      fecha,
      estado,
      preguntas
    } = req.body;

    if (!preguntas || preguntas.length === 0) {
      return res.status(400).json({
        error: 'No hay preguntas para guardar'
      });
    }

    const nuevaEvaluacion = {
      titulo,
      time,
      fecha,
      estado,
      preguntas
    };

    const docRef = await db.collection(process.env.COLLECTION_NAME).add(nuevaEvaluacion);
    res.json({
      id: docRef.id,
      message: 'Evaluación guardada con éxito 🚀'
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({
      error: 'Error al guardar la evaluación'
    });
  }
});

// Endpoint para subir imágenes
app.post("/upload", upload.single("file"),verifyMyToken, async (req, res) => {
  if (!req.file) {
    return res.status(400).json({
      error: "No se subió archivo"
    });
  }
  try {
    const result = await imagekit.upload({
      file: req.file.buffer, // buffer de la imagen
      fileName: req.file.originalname,
    });

    res.json({
      url: result.url
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({
      error: "Error subiendo imagen"
    });
  }
});

app.get("/evaluations", verifyMyToken,  async (req, res) => {
  try {
    const evaluationRef = db.collection(process.env.COLLECTION_NAME);
    const evaluationsSnapshot = await evaluationRef.get();

    if (evaluationsSnapshot.empty) {
      return res.status(404).json({
        message: "No evaluations found"
      });
    }

    const evaluations = evaluationsSnapshot.docs.map(doc => {
      const {
        titulo,
        estado
      } = doc.data();
      return {
        id: doc.id,
        titulo,
        estado
      };
    });

    res.json(evaluations);
  } catch (error) {
    console.error("Error fetching evaluations:", error);
    res.status(500).json({
      error: "Failed to fetch evaluations"
    });
  }
});

app.get("/results", verifyMyToken, async (req, res) => {
  try {
    const resultRef = db.collection(process.env.COLLECTION_NAME2);
    const resultsSnapshot = await resultRef.where("estado", "==", "Finalizada").get();

    if (resultsSnapshot.empty) {
      return res.status(404).json({
        message: "No results found"
      });
    }

    const results = resultsSnapshot.docs.map(doc => {
      const {
        nombre,
        grupo
      } = doc.data();
      return {
        nombre,
        grupo
      };
    });

    res.json(results);
  } catch (error) {
    console.error("Error fetching results:", error);
    res.status(500).json({
      error: "Failed to fetch results"
    });
  }
});

app.get("/results2",verifyMyToken, async (req, res) => {
  try {
    const resultRef = db.collection(process.env.COLLECTION_NAME2);
    const resultsSnapshot = await resultRef.where("estado", "==", "Calificada").get();

    if (resultsSnapshot.empty) {
      return res.status(404).json({
        message: "No results found"
      });
    }

    const results = resultsSnapshot.docs.map(doc => {
      const {
        nombre,
        titulo,
        grupo
      } = doc.data();
      return {
        nombre,
        titulo,
        grupo
      };
    });

    res.json(results);
  } catch (error) {
    console.error("Error fetching results:", error);
    res.status(500).json({
      error: "Failed to fetch results"
    });
  }
});

app.get("/evaStudent",verifyMyToken, async (req, res) => {
  try {
    const evaluationRef = db.collection(process.env.COLLECTION_NAME);
    const evaluationsSnapshot = await evaluationRef
      .where("estado", "==", "Activada")
      .get();

    if (evaluationsSnapshot.empty) {
      return res.status(404).json({
        message: "No evaluations found"
      });
    }

    const evaluations = evaluationsSnapshot.docs.map(doc => {
      const {
        titulo
      } = doc.data();
      return {
        id: doc.id,
        titulo
      };
    });

    res.json(evaluations);
  } catch (error) {
    console.error("Error fetching evaluations:", error);
    res.status(500).json({
      error: "Failed to fetch evaluations"
    });
  }
});

app.get("/evaluacion/:titulo",verifyMyToken, async (req, res) => {
  try {
    const titulo = req.params.titulo;

    // Buscar en la colección por título
    const snapshot = await db.collection(process.env.COLLECTION_NAME)
      .where("titulo", "==", titulo)
      .get();

    if (snapshot.empty) {
      return res.status(404).json({
        error: "Evaluación no encontrada"
      });
    }

    //Obtenemos el primero
    const evaluation = snapshot.docs[0].data();

    res.json({
      id: snapshot.docs[0].id,
      ...evaluation
    });

  } catch (error) {
    console.error("Error obteniendo evaluación:", error);
    res.status(500).json({
      error: "Error al obtener la evaluación"
    });
  }
});

app.get("/result/:nombre", verifyMyToken, async (req, res) => {
  try {
    const nombre = req.params.nombre;

    // Buscar en la colección por título
    const snapshot = await db.collection(process.env.COLLECTION_NAME2)
      .where("nombre", "==", nombre)
      .get();

    if (snapshot.empty) {
      return res.status(404).json({
        error: "Evaluación no encontrada"
      });
    }

    //Obtenemos el primero
    const result = snapshot.docs[0].data();

    res.json({
      id: snapshot.docs[0].id,
      ...result
    });

  } catch (error) {
    console.error("Error obteniendo evaluación:", error);
    res.status(500).json({
      error: "Error al obtener la evaluación"
    });
  }
});

app.put("/edit/evaluaciones/:evaluacionId/pregunta/:preguntaIndex",verifyMyToken, async (req, res) => {
  try {
    const {
      evaluacionId,
      preguntaIndex
    } = req.params;
    const nuevaPregunta = req.body;

    const evalRef = db.collection(process.env.COLLECTION_NAME).doc(evaluacionId);

    // Traemos las preguntas actuales
    const evalSnap = await evalRef.get();
    if (!evalSnap.exists) {
      return res.status(404).json({
        error: "Evaluación no encontrada"
      });
    }

    const evaluacion = evalSnap.data();
    const preguntas = evaluacion.preguntas || [];

    const index = parseInt(preguntaIndex, 10);
    if (isNaN(index) || index < 0 || index >= preguntas.length) {
      return res.status(400).json({
        error: "Índice de pregunta inválido"
      });
    }

    // Reemplazamos la pregunta en la posición indicada
    preguntas[index] = nuevaPregunta;

    // Guardamos de nuevo en Firestore
    await evalRef.update({
      preguntas
    });

    res.json({
      message: "Pregunta actualizada correctamente"
    });
  } catch (error) {
    console.error("Error al actualizar la pregunta:", error);
    res.status(500).json({
      error: "Error al actualizar la pregunta"
    });
  }
});

app.delete('/evaluacionDelete/:titulo',verifyMyToken, async (req, res) => {
  try {
    const {
      titulo
    } = req.params;

    // Buscar la evaluación por el título
    const snapshot = await db.collection(process.env.COLLECTION_NAME)
      .where('titulo', '==', titulo)
      .get();

    if (snapshot.empty) {
      return res.status(404).json({
        error: 'Evaluación no encontrada'
      });
    }

    // Eliminar todos los documentos que coincidan con ese título
    snapshot.forEach(async (doc) => {
      await db.collection('evaluaciones').doc(doc.id).delete();
    });

    res.json({
      message: `Evaluación "${titulo}" eliminada con éxito`
    });
  } catch (error) {
    console.error('Error eliminando evaluación:', error);
    res.status(500).json({
      error: 'Error al eliminar evaluación'
    });
  }
});

// Cambiar estado de una evaluación por título
app.put('/evaluation/:titulo/estado',verifyMyToken, async (req, res) => {
  try {
    const {
      titulo
    } = req.params;
    const {
      estado
    } = req.body;

    const evaluacionesRef = db.collection(process.env.COLLECTION_NAME);
    const snapshot = await evaluacionesRef.where('titulo', '==', titulo).get();

    if (snapshot.empty) {
      return res.status(404).json({
        error: 'Evaluación no encontrada'
      });
    }

    snapshot.forEach(async doc => {
      await evaluacionesRef.doc(doc.id).update({
        estado
      });
    });

    res.json({
      message: `Estado actualizado a ${estado}`
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({
      error: 'Error al actualizar estado'
    });
  }
});

app.put('/result/:nombre/estado',verifyMyToken, async (req, res) => {
  try {
    const {
      nombre
    } = req.params;
    const {
      estado
    } = req.body;

    const evaluacionesRef = db.collection(process.env.COLLECTION_NAME2);
    const snapshot = await evaluacionesRef.where('nombre', '==', nombre).get();

    if (snapshot.empty) {
      return res.status(404).json({
        error: 'Evaluación no encontrada'
      });
    }

    snapshot.forEach(async doc => {
      await evaluacionesRef.doc(doc.id).update({
        estado
      });
    });

    res.json({
      message: `Estado actualizado a ${estado}`
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({
      error: 'Error al actualizar estado'
    });
  }
});

app.post('/resultEva',verifyMyToken, async (req, res) => {
  try {
    const {
      titulo,
      nombre,
      grupo,
      time,
      fecha,
      estado,
      preguntas
    } = req.body;

    if (!preguntas || preguntas.length === 0) {
      return res.status(400).json({
        error: 'No hay preguntas para guardar'
      });
    }

    const nuevaEvaluacion = {
      titulo,
      nombre,
      grupo,
      time,
      fecha,
      estado,
      preguntas
    };

    const docRef = await db.collection(process.env.COLLECTION_NAME2).add(nuevaEvaluacion);
    res.json({
      id: docRef.id,
      message: 'Evaluación guardada con éxito 🚀'
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({
      error: 'Error al guardar la evaluación'
    });
  }
});

/*
app.post("/create-users", async (req, res) => {
  try {
    const {
      numUsers
    } = req.body;

    if (!numUsers || numUsers <= 0) {
      return res.status(400).json({
        error: "Número inválido"
      });
    }

    const batch = db.batch();

    for (let i = 1; i <= numUsers; i++) {
      const username = `estudiante${i}`;
      const password = `estudiante${i}`;

      const userRef = db.collection(process.env.COLLECTION_NAME3).doc(username);

      batch.set(userRef, {
        username,
        password
      });
    }

    await batch.commit();

    res.json({
      message: `${numUsers} usuarios creados`
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({
      error: "Error creando usuarios"
    });
  }
});*/

app.get("/calificar/:titulo/:nombre",verifyMyToken, async (req, res) => {
  try {
    const titulo = req.params.titulo;
    const nombre = req.params.nombre;

    // 1️⃣ Traer la evaluación original
    const evalSnap = await db.collection(process.env.COLLECTION_NAME)
      .where("titulo", "==", titulo)
      .get();

    if (evalSnap.empty) {
      return res.status(404).json({
        error: "Evaluación no encontrada"
      });
    }

    const evaluacion = evalSnap.docs[0].data();

    // 2️⃣ Traer el resultado del estudiante
    const resultadosSnap = await db.collection(process.env.COLLECTION_NAME2)
      .where("titulo", "==", titulo)
      .where("nombre", "==", nombre)
      .get();

    if (resultadosSnap.empty) {
      return res.status(404).json({
        error: "No hay resultado para este estudiante en esta evaluación"
      });
    }

    const resultado = resultadosSnap.docs[0].data();

    if (!resultado.preguntas || !evaluacion.preguntas) {
      return res.status(400).json({
        error: "Datos incompletos en resultado o evaluación"
      });
    }

    const preguntasResultado = resultado.preguntas;
    const preguntasEvaluacion = evaluacion.preguntas;

    let correctas = 0;
    let preguntasCorrectas = 0;

    const tiposManual = ["audio-video", "canva", "respuesta-corta"];

    // Total de preguntas (todas, incluidas manuales)
    const totalPreguntas = preguntasEvaluacion.length;

    // 🔥 Valor de cada pregunta (nota sobre 5)
    const valorPorPregunta = 5 / totalPreguntas;

    let manual = false;

    const calificacion = preguntasResultado.map((preg, index) => {
      const evalPreg = preguntasEvaluacion[index];
      let esCorrecta = false;
      let respuestaCorrecta = null;
      let respuestaEstudiante = null;
      let detallePregunta = {};

      if (tiposManual.includes(evalPreg.tipo)) {
        manual = true;
        detallePregunta = {
          enunciado: evalPreg.contenido?.enunciado,
          tipo: "manual",
          respuestaCorrecta: "Calificación pendiente",
          respuestaEstudiante: preg.respuesta || "—"
        };
      } else {
        switch (evalPreg.tipo) {
          case "seleccion-multiple": {
            respuestaCorrecta = evalPreg.contenido?.correcta;
            respuestaEstudiante = preg.respuesta?.index;
            esCorrecta = respuestaCorrecta === respuestaEstudiante;

            if (esCorrecta) {
              correctas += valorPorPregunta;
              preguntasCorrectas++;
            }

            // 🔤 función para convertir índice en letra
            const toLetter = (i) => i != null ? String.fromCharCode(97 + i) : null;

            detallePregunta = {
              enunciado: evalPreg.contenido?.enunciado,
              respuestaEstudiante: toLetter(respuestaEstudiante),
              respuestaCorrecta: toLetter(respuestaCorrecta),
              esCorrecta,
              puntos: esCorrecta ? valorPorPregunta.toFixed(2) : 0,
              tipo: evalPreg.tipo,
              automatico: !tiposManual.includes(evalPreg.tipo)
            };
            break;
          }

          case "arrastrar-y-soltar": {
            const itemsEval = evalPreg.contenido?.items || [];
            const categoriasEst = preg.categorias || [];

            let correctosArrastrar = 0;

            // 🔥 Arreglo con detalle por ítem
            const detalleItems = itemsEval.map(itemEval => {
              const categoriaEst = categoriasEst.find(cat =>
                cat.items.some(it => it.texto === itemEval.texto)
              );

              const respuestaEst = categoriaEst ?
                `${itemEval.texto} → ${categoriaEst.texto}` :
                `${itemEval.texto} → (sin respuesta)`;

              const esCorrecto = categoriaEst && categoriaEst.texto === itemEval.categoriaCorrecta;
              if (esCorrecto) correctosArrastrar++;

              return {
                item: itemEval.texto,
                respuestaCorrecta: `${itemEval.texto} → ${itemEval.categoriaCorrecta}`,
                respuestaEstudiante: respuestaEst,
                esCorrecta: esCorrecto
              };
            });

            const totalItems = itemsEval.length;
            const valorPorItem = 1 / totalItems;

            const puntosRelativos = correctosArrastrar * valorPorItem;
            const puntos = puntosRelativos * valorPorPregunta;

            correctas += puntos;

            esCorrecta = (correctosArrastrar === totalItems);

            if (esCorrecta) {
              preguntasCorrectas++;
            }

            detallePregunta = {
              enunciado: evalPreg.contenido?.enunciado,
              totalItems,
              correctosArrastrar,
              puntosObtenidos: puntos.toFixed(2),
              esCorrecta,
              tipo: evalPreg.tipo,
              automatico: !tiposManual.includes(evalPreg.tipo),
              detalle: detalleItems // 👈 ahora tienes el detalle por ítem
            };
            break;
          }

          case "completar-espacios": {
            const respuestasCorrectas = evalPreg.contenido?.respuestas || [];
            const respuestasEstudiante = preg.respuestas || [];
            const totalEspacios = respuestasCorrectas.length;

            let puntosRelativos = 0; // valor 0–1 relativo
            const valorPorItem = 1 / totalEspacios;

            const detalleInputs = respuestasCorrectas.map((respCorrecta, i) => {
              const respEst = respuestasEstudiante[i] || "";
              const esCorrecta = respCorrecta.toLowerCase().trim() === respEst.toLowerCase().trim();
              if (esCorrecta) puntosRelativos += valorPorItem;

              return {
                input: i + 1,
                respuestaCorrecta: respCorrecta,
                respuestaEstudiante: respEst,
                esCorrecta
              };
            });

            // ✅ Escalar los puntos relativos al valor de la pregunta en la escala de 5
            const puntos = puntosRelativos * valorPorPregunta;

            correctas += puntos;

            if (puntosRelativos === 1) {
              preguntasCorrectas++;
            }

            detallePregunta = {
              enunciado: evalPreg.contenido?.enunciado,
              tipo: evalPreg.tipo,
              puntosObtenidos: puntos.toFixed(2), // ya en la escala de 5
              valorPorPregunta,
              detalle: detalleInputs,
              tipo: evalPreg.tipo,
              automatico: !tiposManual.includes(evalPreg.tipo)
            };
            break;
          }

          case "emparejamiento": {
            const paresCorrectos = evalPreg.contenido?.pares || [];
            const conexionesEst = preg.conexiones || [];

            let aciertos = 0;

            conexionesEst.forEach(cnx => {
              const match = paresCorrectos.find(
                p => p.izquierda === cnx.izquierda && p.derecha === cnx.derecha
              );
              if (match) aciertos++;
            });

            const valorPorPar = 1 / paresCorrectos.length;
            const puntosRelativos = aciertos * valorPorPar; // 0–1 relativo a esta pregunta

            // ✅ Escalar a la nota sobre 5
            const puntos = puntosRelativos * valorPorPregunta;

            correctas += puntos;

            if (aciertos === paresCorrectos.length) {
              preguntasCorrectas++;
            }

            detallePregunta = {
              enunciado: evalPreg.contenido?.enunciado,
              // 🔹 Convertimos los objetos a texto legible
              respuestaEstudiante: conexionesEst
                .map(cnx => `${cnx.izquierda} → ${cnx.derecha}`)
                .join(", "),
              respuestaCorrecta: paresCorrectos
                .map(p => `${p.izquierda} → ${p.derecha}`)
                .join(", "),
              aciertos,
              totalPares: paresCorrectos.length,
              puntosObtenidos: puntos.toFixed(2), // ya en escala de 5
              valorPorPregunta,
              esCorrecta: aciertos === paresCorrectos.length,
              tipo: evalPreg.tipo,
              automatico: !tiposManual.includes(evalPreg.tipo)
            };
            break;
          }

          case "imagen_interactiva": {
            const zonasCorrectas = evalPreg.contenido.zonas.map(z => z.nombre);
            const zonasEstudiante = preg.zonas.map(z => z.nombre);

            let aciertos = 0;
            zonasCorrectas.forEach(nombreCorrecto => {
              if (zonasEstudiante.includes(nombreCorrecto)) {
                aciertos++;
              }
            });

            // proporción de aciertos en esta pregunta (0–1)
            const puntosRelativos = aciertos / zonasCorrectas.length;

            // ✅ escalar a la nota sobre 5
            const puntos = puntosRelativos * valorPorPregunta;

            correctas += puntos;

            if (aciertos === zonasCorrectas.length) {
              preguntasCorrectas++;
            }

            detallePregunta = {
              enunciado: evalPreg.contenido?.enunciado,
              respuestaCorrecta: zonasCorrectas,
              respuestaEstudiante: zonasEstudiante,
              aciertos,
              totalZonas: zonasCorrectas.length,
              puntosObtenidos: puntos.toFixed(2), // ya escalado a la nota final
              valorPorPregunta,
              esCorrecta: aciertos === zonasCorrectas.length,
              tipo: evalPreg.tipo,
              automatico: !tiposManual.includes(evalPreg.tipo)
            };
            break;
          }


          default: {
            detallePregunta = {
              enunciado: evalPreg.contenido?.enunciado,
              mensaje: "⚠️ Tipo de pregunta no soportado aún"
            };
          }
        }

      }


      return detallePregunta;
    });

    const preguntasAuto = preguntasEvaluacion.filter(
      (p) => !tiposManual.includes(p.tipo)
    );

    const totalPreguntas2 = preguntasAuto.length;
    const notaFinal = correctas.toFixed(2);
    const porcentaje = ((correctas / totalPreguntas2) * 100).toFixed(2);

    // 1️⃣ Convertir tiempo de la evaluación a segundos
    const tiempoEvaluacionSegundos = evaluacion.time * 60;

    // 2️⃣ Convertir resultado.time ("mm:ss") a segundos
    const partes = resultado.time.split(':'); // ["25", "12"]
    const minutos = parseInt(partes[0], 10);
    const segundos = parseInt(partes[1], 10);
    const tiempoResultadoSegundos = minutos * 60 + segundos;

    // 3️⃣ Calcular el tiempo que demoró el estudiante
    const tiempoDemorado = tiempoEvaluacionSegundos - tiempoResultadoSegundos;


    return res.json({
      titulo: evaluacion.titulo,
      estudiante: resultado.nombre,
      totalPreguntas2,
      preguntasCorrectas,
      correctas,
      notaFinal,
      manual,
      porcentaje,
      detalle: calificacion,
      tiempoDemorado,
    });

  } catch (error) {
    console.error("Error al calificar:", error);
    res.status(500).json({
      error: "Error al calificar resultados"
    });
  }
});

app.get("/calificar2/:titulo/:grupo",verifyMyToken, async (req, res) => {
  try {
    const {
      titulo,
      grupo
    } = req.params;

    // Traer evaluación original
    const evalSnap = await db.collection(process.env.COLLECTION_NAME)
      .where("titulo", "==", titulo)
      .get();

    if (evalSnap.empty) {
      return res.status(404).json({
        error: "Evaluación no encontrada"
      });
    }

    const evaluacion = evalSnap.docs[0].data();

    // Traer TODOS los resultados de estudiantes con ese título
    const resultadosSnap = await db.collection(process.env.COLLECTION_NAME2)
      .where("titulo", "==", titulo)
      .where("estado", "==", "Calificada")
      .where("grupo", "==", grupo)
      .get();

    if (resultadosSnap.empty) {
      return res.status(404).json({
        error: "No hay resultados para esta evaluación"
      });
    }

    const resultados = resultadosSnap.docs.map(doc => {
      const resultado = doc.data();
      return calculo(evaluacion, resultado);
    });

    return res.json(resultados);

  } catch (error) {
    console.error("Error al calificar:", error);
    res.status(500).json({
      error: "Error al calificar resultados"
    });
  }
});


app.listen(PORT, () => {
  console.log(`Express server listening at http://localhost:${PORT}`);
});