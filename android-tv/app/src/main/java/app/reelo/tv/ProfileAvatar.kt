package app.reelo.tv

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp

/** Ilustrações originais: cada perfil conserva uma personagem pela sua cor. */
@Composable
fun ProfileAvatar(color: Long, size: Dp = 58.dp) {
    val style = ((color xor (color shr 8)) and 3).toInt()
    Canvas(Modifier.size(size).clip(RoundedCornerShape(10.dp)).background(Color(color.toInt()))) {
        val w = this.size.width
        val h = this.size.height
        val cream = Color(0xFFFFE8CE)
        val ink = Color(0xFF191923)
        when (style) {
            0 -> { // Explorador com capacete
                drawCircle(Color.White.copy(alpha = .22f), w * .36f, Offset(w*.5f,h*.48f))
                drawRoundRect(cream, Offset(w*.18f,h*.22f), Size(w*.64f,h*.58f), CornerRadius(w*.25f))
                drawRoundRect(ink, Offset(w*.25f,h*.32f), Size(w*.5f,h*.3f), CornerRadius(w*.12f))
                drawLine(Color.White, Offset(w*.34f,h*.4f), Offset(w*.48f,h*.4f), w*.035f)
                drawCircle(Color(0xFFE50914),w*.04f,Offset(w*.7f,h*.7f))
            }
            1 -> { // Gato
                val ears=Path().apply { moveTo(w*.2f,h*.46f); lineTo(w*.18f,h*.12f); lineTo(w*.43f,h*.31f); lineTo(w*.61f,h*.31f); lineTo(w*.83f,h*.12f); lineTo(w*.8f,h*.5f); close() }
                drawPath(ears,cream); drawOval(cream,Offset(w*.17f,h*.3f),Size(w*.66f,h*.51f))
                drawCircle(ink,w*.045f,Offset(w*.37f,h*.52f));drawCircle(ink,w*.045f,Offset(w*.64f,h*.52f))
                drawLine(ink,Offset(w*.45f,h*.65f),Offset(w*.55f,h*.65f),w*.035f)
            }
            2 -> { // Robô
                drawLine(cream,Offset(w*.5f,h*.14f),Offset(w*.5f,h*.3f),w*.04f)
                drawCircle(cream,w*.055f,Offset(w*.5f,h*.13f))
                drawRoundRect(cream,Offset(w*.17f,h*.28f),Size(w*.66f,h*.52f),CornerRadius(w*.1f))
                drawRoundRect(ink,Offset(w*.25f,h*.4f),Size(w*.5f,h*.2f),CornerRadius(w*.04f))
                drawCircle(Color(0xFF51D6B5),w*.045f,Offset(w*.37f,h*.5f));drawCircle(Color(0xFF51D6B5),w*.045f,Offset(w*.63f,h*.5f))
                drawLine(ink,Offset(w*.39f,h*.69f),Offset(w*.61f,h*.69f),w*.035f)
            }
            else -> { // Personagem de cinema com óculos
                drawOval(cream,Offset(w*.22f,h*.19f),Size(w*.56f,h*.68f))
                drawCircle(ink,w*.12f,Offset(w*.36f,h*.47f));drawCircle(ink,w*.12f,Offset(w*.65f,h*.47f))
                drawLine(ink,Offset(w*.44f,h*.45f),Offset(w*.56f,h*.45f),w*.04f)
                drawArc(ink,0f,180f,false,Offset(w*.37f,h*.6f),Size(w*.27f,h*.14f),style=Stroke(w*.035f))
            }
        }
    }
}
