package io.github.trarkos.dito

import ai.onnxruntime.OnnxTensor
import ai.onnxruntime.OrtEnvironment
import ai.onnxruntime.OrtSession
import android.content.Context
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Matrix
import android.graphics.Paint
import android.graphics.Rect
import org.json.JSONObject
import java.nio.ByteBuffer
import java.nio.ByteOrder
import java.nio.FloatBuffer
import kotlin.math.ceil
import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToInt

/** Um trecho de texto e o lugar dele na imagem. */
class Found(val text: String, val box: Rect)

/**
 * Lê o texto de uma imagem no próprio aparelho, com o PP-OCRv6 (PaddleOCR).
 * Um modelo acha as linhas e outro lê cada uma. Nada é gravado nem enviado.
 */
class Eyes(context: Context) : AutoCloseable {
    private val env = OrtEnvironment.getEnvironment()
    private val options = OrtSession.SessionOptions().apply {
        setIntraOpNumThreads((Runtime.getRuntime().availableProcessors() / 2).coerceIn(2, 4))
    }
    private val finder = open(context, "leitor/achar.onnx")
    private val reader = open(context, "leitor/ler.onnx")
    private val letters = context.assets.open("leitor/letras.json").use { JSONObject(String(it.readBytes())) }
        .getJSONArray("characters").let { list -> Array(list.length()) { list.getString(it) } }

    private fun open(context: Context, name: String): OrtSession = env.createSession(context.assets.open(name).use { it.readBytes() }, options)

    /** Todos os trechos da imagem, com as linhas da mesma mensagem já juntas. */
    fun read(image: Bitmap): List<Found> = group(pieces(image))

    /** Linha por linha, sem juntar as que parecem da mesma mensagem. */
    fun rows(image: Bitmap): List<Found> = lines(words(find(image)).mapNotNull { box -> spell(image, box)?.let { Found(it, box) } })

    /** Tira as teclas do teclado: vários trechos de uma letra só, lado a lado. */
    private fun words(boxes: List<Rect>): List<Rect> {
        val single = boxes.filter { it.width() < it.height() * 1.3f }
        return boxes.filter { box -> box !in single || single.count { it.centerY() in box.top..box.bottom } < 5 }
    }

    private fun pieces(image: Bitmap) = find(image).mapNotNull { box -> spell(image, box)?.let { Found(it, box) } }

    override fun close() {
        finder.close()
        reader.close()
        options.close()
    }

    /** A imagem no tamanho pedido, no formato que os modelos esperam: azul, verde e vermelho em camadas separadas. */
    private fun tensor(image: Bitmap, part: Rect, width: Int, height: Int, total: Int, mean: FloatArray, scale: FloatArray): OnnxTensor {
        val small = Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888)
        val move = Matrix().apply {
            setTranslate(-part.left.toFloat(), -part.top.toFloat())
            postScale(width / part.width().toFloat(), height / part.height().toFloat())
        }
        Canvas(small).drawBitmap(image, move, Paint(Paint.FILTER_BITMAP_FLAG))
        val pixels = IntArray(width * height)
        small.getPixels(pixels, 0, width, 0, 0, width, height)
        small.recycle()
        val data = ByteBuffer.allocateDirect(3 * total * height * 4).order(ByteOrder.nativeOrder()).asFloatBuffer()
        for (layer in 0 until 3) for (y in 0 until height) for (x in 0 until width) {
            val value = (pixels[y * width + x] shr (8 * layer) and 255) / 255f
            data.put((layer * height + y) * total + x, (value - mean[layer]) / scale[layer])
        }
        return OnnxTensor.createTensor(env, data, longArrayOf(1, 3, height.toLong(), total.toLong()))
    }

    private fun <T> run(session: OrtSession, input: OnnxTensor, use: (FloatBuffer, LongArray) -> T): T = input.use {
        session.run(mapOf(session.inputNames.first() to input)).use { result ->
            val out = result[0] as OnnxTensor
            use(out.floatBuffer, out.info.shape)
        }
    }

    /** Onde estão as linhas de texto. */
    private fun find(image: Bitmap): List<Rect> {
        val ratio = min(1f, LONGEST / max(image.width, image.height).toFloat())
        val width = max(32, ceil(image.width * ratio / 32).toInt() * 32)
        val height = max(32, ceil(image.height * ratio / 32).toInt() * 32)
        val map = run(finder, tensor(image, Rect(0, 0, image.width, image.height), width, height, width, FIND_MEAN, FIND_SCALE)) { out, _ ->
            FloatArray(width * height).also { out.get(it) }
        }
        val across = image.width / width.toFloat()
        val down = image.height / height.toFloat()
        val seen = BooleanArray(map.size)
        val queue = IntArray(map.size)
        val boxes = mutableListOf<Rect>()
        for (start in map.indices) {
            if (seen[start] || map[start] < 0.3f) continue
            // Junta os pontos vizinhos que o modelo marcou como texto.
            var first = 0
            var last = 0
            var sum = 0f
            var left = width; var right = 0; var top = height; var bottom = 0
            queue[last++] = start
            seen[start] = true
            while (first < last) {
                val at = queue[first++]
                val x = at % width
                val y = at / width
                sum += map[at]
                left = min(left, x); right = max(right, x); top = min(top, y); bottom = max(bottom, y)
                for (dy in -1..1) for (dx in -1..1) {
                    val nx = x + dx
                    val ny = y + dy
                    if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue
                    val next = ny * width + nx
                    if (!seen[next] && map[next] >= 0.3f) { seen[next] = true; queue[last++] = next }
                }
            }
            val w = right - left + 1
            val h = bottom - top + 1
            if (min(w, h) < 3 || sum / last < 0.6f || h > w * 1.5f) continue
            // O modelo marca só o miolo da linha; a caixa volta ao tamanho das letras.
            val grow = w * h * 1.5f / (2 * (w + h))
            val box = Rect(
                ((left - grow) * across).toInt(), ((top - grow) * down).toInt(),
                ceil((right + 1 + grow) * across).toInt(), ceil((bottom + 1 + grow) * down).toInt(),
            )
            if (box.intersect(0, 0, image.width, image.height)) boxes += box
            if (boxes.size >= MOST) break
        }
        return boxes
    }

    /** O que está escrito em uma linha, ou null se não deu para ler com segurança. */
    private fun spell(image: Bitmap, box: Rect): String? {
        val width = ceil(TALL * box.width() / box.height().toFloat()).toInt().coerceIn(1, 3200)
        return run(reader, tensor(image, box, width, TALL, max(320, width), HALF, HALF)) { out, shape ->
            val steps = shape[1].toInt()
            val options = shape[2].toInt()
            val row = FloatArray(options)
            val text = StringBuilder()
            var before = 0
            var sum = 0f
            var count = 0
            for (step in 0 until steps) {
                out.get(row)
                var best = 0
                for (i in 1 until options) if (row[i] > row[best]) best = i
                if (best != 0 && best != before) {
                    text.append(letters.getOrElse(best - 1) { "" })
                    sum += row[best]
                    count++
                }
                before = best
            }
            text.toString().trim().takeIf { it.isNotEmpty() && sum / count >= 0.6f }
        }
    }

    companion object {
        private const val LONGEST = 1600f
        private const val TALL = 48
        private const val MOST = 120
        private val FIND_MEAN = floatArrayOf(0.485f, 0.456f, 0.406f)
        private val FIND_SCALE = floatArrayOf(0.229f, 0.224f, 0.225f)
        private val HALF = floatArrayOf(0.5f, 0.5f, 0.5f)
        private val CLOCK = Regex("""\s*\b\d{1,2}:\d{2}(\s?[AaPp]\.?[Mm]\.?)?\W*$""")
        private val PORTUGUESE = ("não sim você voce eu ele ela estou está são sou tenho tem vou posso que para pra com uma um os da em mas muito " +
            "obrigado obrigada bem também meu minha seu sua isso porque quando onde hoje amanhã ao dos das nos pelo pela foi ser mais por já").split(' ').toSet()
        private val ENGLISH = ("the and is are was were be been to of in on at for from with you your we our they it this that have has had will would " +
            "can could should i'm it's don't what when where who why how not all any now new out up about if but or so just my she he please thanks " +
            "thank hello hi good great know want need get let's by an after before here there yes").split(' ').toSet()

        /** Junta pedaços da mesma linha. */
        private fun lines(pieces: List<Found>): List<Found> {
            val rows = mutableListOf<Found>()
            for (piece in pieces.sortedBy { it.box.left }) {
                val at = rows.indexOfLast { row ->
                    val shared = min(row.box.bottom, piece.box.bottom) - max(row.box.top, piece.box.top)
                    val height = min(row.box.height(), piece.box.height())
                    shared > height * 0.6f && piece.box.left - row.box.right < height * 0.8f
                }
                if (at < 0) rows += piece else rows[at] = join(rows[at], piece)
            }
            return rows
        }

        /** Junta pedaços da mesma linha e linhas da mesma mensagem. */
        fun group(pieces: List<Found>): List<Found> {
            val blocks = mutableListOf<Pair<Found, Rect>>() // o bloco e a última linha dele
            for (row in lines(pieces).map { Found(it.text.replace(CLOCK, "").trim(), it.box) }.filter { it.text.isNotEmpty() }.sortedBy { it.box.top }) {
                val at = blocks.indexOfLast { (_, line) ->
                    val height = min(line.height(), row.box.height())
                    val alike = max(line.height(), row.box.height()) < height * 1.4f
                    val near = row.box.top - line.bottom < height * 0.6f && row.box.top > line.top + height / 2
                    val aligned = kotlin.math.abs(row.box.left - line.left) < height * 1.2f || kotlin.math.abs(row.box.centerX() - line.centerX()) < height
                    alike && near && aligned
                }
                if (at < 0) blocks += row to row.box else blocks[at] = join(blocks[at].first, row) to row.box
            }
            return blocks.map { it.first }
        }

        private fun join(a: Found, b: Found) = Found("${a.text} ${b.text}", Rect(a.box).apply { union(b.box) })

        /** Se vale uma aula: duas palavras ou mais, e não está em português. */
        fun english(text: String): Boolean {
            val words = Regex("""[\p{L}']+""").findAll(text.lowercase().replace('’', '\'')).map { it.value }.toList()
            if (words.count { it.length > 1 } < 2 || words.any { word -> word.any { it > 'ɏ' } }) return false
            val portuguese = words.count { it in PORTUGUESE } + if (text.any { it in "ãõçáâêéíóôúÃÕÇÁÂÊÉÍÓÔÚ" }) 1 else 0
            val english = words.count { it in ENGLISH }
            return english > portuguese || portuguese == 0
        }

        /** Tamanho da imagem usada na leitura; maior que isso só gasta memória. */
        fun fit(width: Int, height: Int): Float = min(1f, 2800f / max(width, height))

        fun scaled(box: Rect, by: Float) = Rect((box.left * by).roundToInt(), (box.top * by).roundToInt(), (box.right * by).roundToInt(), (box.bottom * by).roundToInt())
    }
}
