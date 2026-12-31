import java.awt.image.BufferedImage;
import java.io.*;
import javax.imageio.ImageIO;

public class Pabitra {

  String role  = "Full stack developer";
  String also  = "UI design and AI/ML";
  String study = "B.Tech CSE, LPU";
  String from  = "Balasore, Odisha";

  void print() {
    for (int y = 0; y < ROWS; y++) {
      for (int x = 0; x < COLS; x++)
        screen.print(glow(x, y));
      screen.println();
    }
    for (String line : NAME)
      screen.println(line);
  }

  static final int COLS = 132;
  static final int ROWS = 120;

  static final String[] NAME = {
      " 0101000001    100001011    0001001101    001011 101000111001 00110000101     010000011",
      " 00001011000   100110100    10111010001   110010 011000010101 000001100001    011000100",
      " 110100101110  100011100    100110000101  01000  001100001011  00010011010    010111010",
      "  0011   1001   001 100      0010   1010   0000  11  0000  10   110    0010    011 010",
      "  0101   1101  0001 1100     1001   1000   0101  01  0000  01   100    0010    110 0010",
      "  0110   1001  0111 0100     0111001001    1000  01  0101  00   000   11000   0101 1000",
      "  1001101001   0111 0100     0111001001    1000      0101       010 000011    0000 1011",
      "  0001001101  0010111010     00111001001   1000      0101       010 00001     1000010110",
      "  0010 01     10100101110    1000   1110   0100      1100       001 01010    00001100001",
      "  0110        001    0011    0100    101   1101      0001       110  0100    1100    001",
      "  0101        000     001    1000    010   1100      0100       110   1001   011     1010",
      " 001110     010011   000010 101000001100  00101     100010     01101  00101110100   011100",
      " 100110     000101   010000 011000010110  001001    101001    011101   0001110010   011000",
      " 010101     000001   100001 01100010011   010010    111010    001110   0100110000   101010",
      "",
      "Pabitra Ranjan Hota"
  };

  static final int[] SKIN = {0x00193c, 0x032959, 0x084081, 0x0f5eb1, 0x1f87e5, 0x55b8ff, 0x97deff, 0xc9ecff};
  static final int[] SHIRT = {0x031759, 0x082379, 0x1034a1, 0x1b49d1, 0x2e66fc, 0x608dff, 0x97b8ff, 0xc4d9ff};
  static final String SYNTAX = "{}<>()[]=>&&/>0;01+=";

  final PrintStream screen;
  final String bits;
  final double[][] light = new double[ROWS][COLS];
  final double[][] body = new double[ROWS][COLS];
  final double[][] blue = new double[ROWS][COLS];
  int bit, sign;

  Pabitra(BufferedImage photo, PrintStream screen) {
    this.screen = screen;
    StringBuilder b = new StringBuilder();
    for (char c : "Pabitra Ranjan Hota ".toCharArray())
      b.append(Integer.toBinaryString(256 + c).substring(1));
    bits = b.toString();
    read(photo);
  }

  public static void main(String[] args) throws IOException {
    BufferedImage photo = ImageIO.read(new File("me.png"));
    PrintStream out = new PrintStream(new BufferedOutputStream(System.out));
    new Pabitra(photo, out).print();
    out.flush();
  }

  String glow(int x, int y) {
    if (body[y][x] < 0.5)
      return " ";
    boolean shirt = y > ROWS * 0.7 && blue[y][x] > 0;
    double v = light[y][x];
    int rgb = (shirt ? SHIRT : SKIN)[(int) (v * 8)];
    char c = v > 0.42 && !shirt ? bits.charAt(bit++ % bits.length()) : SYNTAX.charAt(sign++ % SYNTAX.length());
    return paint(rgb, c);
  }

  String paint(int rgb, char c) {
    return String.format("\033[38;2;%d;%d;%dm%c\033[0m", rgb >> 16, rgb >> 8 & 255, rgb & 255, c);
  }

  void read(BufferedImage photo) {
    double[][] raw = new double[ROWS][COLS];
    double[][] tint = new double[ROWS][COLS];
    double w = (double) photo.getWidth() / COLS, h = (double) photo.getHeight() / ROWS;
    for (int y = 0; y < ROWS; y++)
      for (int x = 0; x < COLS; x++) {
        double r = 0, g = 0, b = 0, a = 0, n = 0;
        for (int j = (int) (y * h); j < (int) ((y + 1) * h); j++)
          for (int i = (int) (x * w); i < (int) ((x + 1) * w); i++, n++) {
            int p = photo.getRGB(i, j);
            double alpha = (p >>> 24) / 255.0;
            r += alpha * (p >> 16 & 255);
            g += alpha * (p >> 8 & 255);
            b += alpha * (p & 255);
            a += alpha;
          }
        a = Math.max(a, 0.01);
        raw[y][x] = (0.30 * r + 0.59 * g + 0.11 * b) / a / 255;
        tint[y][x] = (b - r) / a - 1.5;
        body[y][x] = a / n;
      }
    for (int y = 0; y < ROWS; y++)
      for (int x = 0; x < COLS; x++) {
        double v = raw[y][x] + 1.1 * (raw[y][x] - around(raw, x, y, 1)) + 0.22 * (raw[y][x] - around(raw, x, y, 9));
        light[y][x] = Math.pow(Math.max(0, Math.min(0.999, 1.4 * v - 0.02)), 0.8);
        blue[y][x] = around(tint, x, y, 4);
      }
  }

  double around(double[][] v, int x, int y, int r) {
    double sum = 0, n = 0;
    for (int j = Math.max(0, y - r); j <= Math.min(ROWS - 1, y + r); j++)
      for (int i = Math.max(0, x - r); i <= Math.min(COLS - 1, x + r); i++)
        if (body[j][i] > 0.5) {
          sum += v[j][i];
          n++;
        }
    return n == 0 ? v[y][x] : sum / n;
  }
}
