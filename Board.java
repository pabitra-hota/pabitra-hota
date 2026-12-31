import java.io.IOException;
import java.nio.file.*;
import java.time.*;
import java.time.format.TextStyle;
import java.util.*;

public class Board {

  record Day(LocalDate date, int count, int level) {}

  static final String[] SHADE = {"#22355f", "#2f6fd6", "#4a9aff", "#8fc6fa", "#dcecff"};
  static final double TERM = 0.541;

  final List<Day> days = new ArrayList<>();
  final Map<String, Long> code = new LinkedHashMap<>();
  int total, repos;

  Board(Path data) throws IOException {
    for (String line : Files.readAllLines(data)) {
      String[] part = line.split("\t");
      switch (part[0]) {
        case "total" -> total = Integer.parseInt(part[1]);
        case "repos" -> repos = Integer.parseInt(part[1]);
        case "day" -> days.add(new Day(LocalDate.parse(part[1]), Integer.parseInt(part[2]), Integer.parseInt(part[3])));
        case "code" -> code.merge(part[1], Long.parseLong(part[2]), Long::sum);
        default -> throw new IOException("Unknown line: " + line);
      }
    }
  }

  public static void main(String[] args) throws IOException {
    Board board = new Board(Path.of(args[0]));
    Path out = Files.createDirectories(Path.of(args[1]));
    Files.writeString(out.resolve("board.svg"), board.calendar(880, 53));
    Files.writeString(out.resolve("board-mobile.svg"), board.calendar(440, 26));
    Files.writeString(out.resolve("numbers.svg"), board.numbers(880, 262, 470));
    Files.writeString(out.resolve("numbers-mobile.svg"), board.numbers(440, 480, 22));
  }

  String calendar(int width, int weeks) throws IOException {
    LocalDate last = days.get(days.size() - 1).date();
    LocalDate sunday = last.minusDays(last.getDayOfWeek().getValue() % 7).minusWeeks(weeks - 1);
    double step = (width - 44.0) / weeks, top = 96, gap = 17;
    StringBuilder cells = new StringBuilder(), months = new StringBuilder(), path = new StringBuilder();
    List<double[]> stops = new ArrayList<>();
    List<Day> busy = new ArrayList<>();
    double x = 0, y = 0, length = 0;
    int month = -1, sum = 0;
    for (Day day : days) {
      long past = Duration.between(sunday.atStartOfDay(), day.date().atStartOfDay()).toDays();
      if (past < 0) continue;
      double cx = 22 + step * (past / 7 + 0.5), cy = top + gap * (past % 7);
      sum += day.count();
      if (past % 7 == 0 && day.date().getMonthValue() != month && day.date().getDayOfMonth() < 8 && past / 7 < weeks - 1) {
        month = day.date().getMonthValue();
        months.append(text(cx - 5, top + gap * 7 + 8, 14, "#93a9cc", day.date().getMonth().getDisplayName(TextStyle.SHORT, Locale.ENGLISH)));
      }
      if (day.level() == 0) {
        cells.append("<text class=\"b\" x=\"%.1f\" y=\"%.1f\" font-size=\"13\" fill=\"%s\">0</text>".formatted(cx - 3.9, cy + 4.6, SHADE[0]));
        continue;
      }
      if (stops.isEmpty()) path.append("M%.1f %.1f".formatted(cx, cy));
      else length += track(path, x, y, cx, cy);
      x = cx;
      y = cy;
      stops.add(new double[] {cx, cy, length});
      busy.add(day);
    }
    double lap = 14, run = 9.5;
    for (int i = 0; i < stops.size(); i++) {
      double[] at = stops.get(i);
      double when = 0.6 + (length == 0 ? 0 : at[2] / length * run);
      String tone = SHADE[busy.get(i).level()];
      cells.append("<rect x=\"%.1f\" y=\"%.1f\" width=\"9\" height=\"12\" fill=\"#0a0a0a\"/>".formatted(at[0] - 4.5, at[1] - 6));
      cells.append("<text class=\"b lit\" style=\"animation-delay:%.2fs\" x=\"%.1f\" y=\"%.1f\" font-size=\"13\" fill=\"%s\">1</text>".formatted(when, at[0] - 3.9, at[1] + 4.6, tone));
    }
    String css = """
        .lit{animation:lit %1$.0fs infinite backwards}@keyframes lit{0%%{fill:#22355f}.01%%{fill:#fff;stroke:#4a9aff;stroke-width:2}5%%{stroke:#4a9aff;stroke-width:0}}\
        .run{stroke-dasharray:.05 2;animation:run %1$.0fs .6s linear infinite backwards}@keyframes run{0%%{stroke-dashoffset:.05}%2$.1f%%,to{stroke-dashoffset:-1.01}}""".formatted(lap, run / lap * 100);
    String line = path + "\"";
    String body = text(22, 34, 21, "#eef5ff", sum + (sum == 1 ? " contribution" : " contributions") + (weeks == 53 ? " in the last 12 months" : " in 26 weeks"))
        + text(22, 60, 15, "#93a9cc", weeks == 53 ? "1 is a day with work on GitHub. 0 is a day without." : "1 is a day with work. 0 is a day without.")
        + "<g fill=\"none\"><path d=\"" + line + " stroke=\"#1f3c78\"/><path class=\"run\" pathLength=\"1\" d=\"" + line + " stroke=\"#4a9aff\" stroke-width=\"2\"/></g>" + cells + months;
    return page(width, 238, sum + " contributions on GitHub, drawn as a calendar of 0 and 1", css, body);
  }

  static double track(StringBuilder path, double x, double y, double cx, double cy) {
    double dx = Math.abs(cx - x), dy = Math.abs(cy - y), slant = Math.min(dx, dy);
    double mx = cx - Math.signum(cx - x) * slant, my = cy - Math.signum(cy - y) * slant;
    path.append("L%.1f %.1fL%.1f %.1f".formatted(mx, my, cx, cy));
    return Math.hypot(mx - x, my - y) + Math.hypot(cx - mx, cy - my);
  }

  String numbers(int width, int height, int right) throws IOException {
    int active = 0, longest = 0, streak = 0;
    Day best = days.get(0);
    for (Day day : days) {
      active += day.count() > 0 ? 1 : 0;
      streak = day.count() > 0 ? streak + 1 : 0;
      longest = Math.max(longest, streak);
      if (day.count() > best.count()) best = day;
    }
    int now = days.get(days.size() - 1).count() > 0 || days.size() < 2 ? streak : before();
    String when = best.date().getDayOfMonth() + " " + best.date().getMonth().getDisplayName(TextStyle.SHORT, Locale.ENGLISH);
    String[][] rows = {{"Contributions", "" + total}, {"Active days", "" + active}, {"Longest streak", days(longest)}, {"Streak now", days(now)}, {"Busiest day", best.count() + " on " + when}, {"Public projects", "" + repos}};
    StringBuilder body = new StringBuilder(text(22, 34, 21, "#eef5ff", "Last 12 months"));
    double edge = width > 440 ? 400 : width - 22;
    for (int i = 0; i < rows.length; i++) {
      double y = 72 + i * 30;
      double from = 22 + rows[i][0].length() * 17 * TERM + 10, to = edge - rows[i][1].length() * 17 * TERM - 10;
      body.append(text(22, y, 17, "#93a9cc", rows[i][0]))
          .append("<path d=\"M%.0f %.0fH%.0f\" stroke=\"#22355f\" stroke-dasharray=\"1 6\"/>".formatted(from, y - 4, to))
          .append(text(edge - rows[i][1].length() * 17 * TERM, y, 17, "#eef5ff", rows[i][1]));
    }
    double top = width > 440 ? 0 : 238;
    body.append(text(right, top + 34, 21, "#eef5ff", "Code in my projects"));
    double all = code.values().stream().mapToLong(Long::longValue).sum();
    List<Map.Entry<String, Long>> list = code.entrySet().stream().filter(e -> e.getValue() >= all / 200).sorted((a, b) -> Long.compare(b.getValue(), a.getValue())).limit(6).toList();
    double most = list.isEmpty() ? 1 : list.get(0).getValue();
    double bar = right + 11 * 17 * TERM + 12, room = width - 22 - bar - 58;
    String bits = bits("Pabitra Ranjan Hota ");
    for (int i = 0; i < list.size(); i++) {
      double y = top + 72 + i * 30, share = list.get(i).getValue() / all * 100;
      int n = Math.max(1, (int) Math.round(list.get(i).getValue() / most * room / 8.4));
      String run = bits.substring(i * 9, i * 9 + n);
      body.append(text(right, y, 17, "#93a9cc", list.get(i).getKey()))
          .append("<text class=\"b\" x=\"%.1f\" y=\"%.1f\" font-size=\"14\" fill=\"%s\">".formatted(bar, y, i == 0 ? "#8fc6fa" : "#4a9aff"));
      for (int k = 0; k < n; k++)
        body.append("<tspan class=\"bit\" style=\"animation-delay:%.2fs\">%c</tspan>".formatted(0.3 + i * 0.12 + k * 0.025, run.charAt(k)));
      body.append("</text>").append(text(bar + n * 8.4 + 10, y, 16, "#eef5ff", Math.round(share) + "%"));
    }
    return page(width, height, "GitHub numbers: " + total + " contributions, " + active + " active days, longest streak " + days(longest), ".bit{animation:bit .01s backwards}@keyframes bit{from{fill-opacity:0}}", body.toString());
  }

  int before() {
    int run = 0;
    for (int i = days.size() - 2; i >= 0 && days.get(i).count() > 0; i--) run++;
    return run;
  }

  static String days(int n) {
    return n + (n == 1 ? " day" : " days");
  }

  static String bits(String s) {
    StringBuilder b = new StringBuilder();
    for (char c : s.toCharArray()) b.append(Integer.toBinaryString(256 + c).substring(1));
    return b.toString();
  }

  static String text(double x, double y, int size, String fill, String s) {
    return "<text x=\"%.1f\" y=\"%.1f\" font-size=\"%d\" fill=\"%s\">%s</text>".formatted(x, y, size, fill, s.replace("&", "&amp;").replace("<", "&lt;"));
  }

  static String font(String name, String file) throws IOException {
    return "@font-face{font-family:%s;src:url(data:font/woff2;base64,%s)}".formatted(name, Base64.getEncoder().encodeToString(Files.readAllBytes(Path.of("fonts", file))));
  }

  static String page(int width, int height, String label, String css, String body) throws IOException {
    return "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 %1$d %2$d\" width=\"%1$d\" height=\"%2$d\" role=\"img\" aria-label=\"%3$s\"><style>%4$s</style><rect width=\"%1$d\" height=\"%2$d\" fill=\"#0a0a0a\"/>%5$s</svg>\n".formatted(width, height, label,
        font("T", "term.woff2") + font("B", "bits.woff2") + "text{font-family:T,monospace;white-space:pre}.b{font-family:B,monospace;font-weight:700}" + css + "@media (prefers-reduced-motion:reduce){*{animation:none!important}}", body);
  }
}
