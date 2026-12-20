import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;
import java.io.*;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.Executors;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** Pure Java 8 calculator API. The browser is only a presentation layer. */
public final class CalculatorServer {
  public static void main(String[] args) throws Exception {
    int port = args.length == 0 ? 8080 : Integer.parseInt(args[0]);
    HttpServer server = HttpServer.create(new InetSocketAddress("127.0.0.1", port), 0);
    server.createContext("/api/health", e -> respond(e, 200, "{\"status\":\"ok\",\"engine\":\"Java 8\"}"));
    server.createContext("/api/evaluate", CalculatorServer::evaluate);
    server.setExecutor(Executors.newFixedThreadPool(4));
    server.start();
    System.out.println("Orbit Java calculator API listening on http://localhost:" + port);
  }
  private static void evaluate(HttpExchange e) throws IOException {
    if (!"POST".equals(e.getRequestMethod())) { respond(e,405,"{\"error\":\"POST required\"}"); return; }
    ByteArrayOutputStream buffer = new ByteArrayOutputStream();
    byte[] chunk = new byte[2048]; int count;
    while ((count = e.getRequestBody().read(chunk)) != -1) buffer.write(chunk, 0, count);
    String body = new String(buffer.toByteArray(), StandardCharsets.UTF_8);
    Matcher em = Pattern.compile("\\\"expression\\\"\\s*:\\s*\\\"((?:\\\\.|[^\\\"\\\\])*)\\\"").matcher(body);
    Matcher am = Pattern.compile("\\\"angleMode\\\"\\s*:\\s*\\\"(DEG|RAD|GRAD)\\\"").matcher(body);
    try {
      if (!em.find()) throw new IllegalArgumentException("Enter an expression");
      String expression = em.group(1).replace("\\\"", "\"").replace("\\\\", "\\");
      String mode = am.find() ? am.group(1) : "DEG";
      double value = new Parser(expression, mode).parse();
      if (Double.isNaN(value) || Double.isInfinite(value)) throw new IllegalArgumentException("Result is undefined");
      respond(e,200,"{\"result\":"+Double.toString(value)+"}");
    } catch (RuntimeException ex) { respond(e,400,"{\"error\":\""+json(ex.getMessage())+"\"}"); }
  }
  private static String json(String s) { return s == null ? "Calculation error" : s.replace("\\","\\\\").replace("\"","\\\""); }
  private static void respond(HttpExchange e, int status, String body) throws IOException {
    byte[] bytes=body.getBytes(StandardCharsets.UTF_8); e.getResponseHeaders().set("Content-Type","application/json; charset=utf-8");
    e.getResponseHeaders().set("Access-Control-Allow-Origin","*"); e.sendResponseHeaders(status,bytes.length); e.getResponseBody().write(bytes); e.close();
  }
  static final class Parser {
    final String s, mode; int p;
    Parser(String s,String mode){this.s=s.replace("π","pi").replace("×","*").replace("÷","/").replace("−","-");this.mode=mode;}
    double parse(){double v=add();ws();if(p<s.length())fail("Unexpected character: "+s.charAt(p));return v;}
    double add(){double v=mul();while(true){ws();if(take('+'))v+=mul();else if(take('-'))v-=mul();else return v;}}
    double mul(){double v=unary();while(true){ws();if(take('*'))v*=unary();else if(take('/'))v/=unary();else if(take('%'))v%=unary();else return v;}}
    double unary(){ws();if(take('+'))return unary();if(take('-'))return -unary();return power();}
    double power(){double a=atom();ws();if(take('^'))return Math.pow(a,unary());return a;}
    double atom(){ws();if(take('(')){double v=add();ws();if(!take(')'))fail("Missing )");return post(v);}if(p<s.length()&&(Character.isDigit(s.charAt(p))||s.charAt(p)=='.'))return post(number());String id=identifier();if(id.isEmpty())fail("Expected a number or function");if(id.equals("pi"))return post(Math.PI);if(id.equals("e"))return post(Math.E);if(id.equals("ans"))return post(0);if(id.equals("rand"))return post(Math.random());ws();if(!take('('))fail("Function needs parentheses");double x=add(), y=0;ws();boolean pair=take(',');if(pair)y=add();ws();if(!take(')'))fail("Missing )");double r;switch(id){case"sin":r=Math.sin(angle(x));break;case"cos":r=Math.cos(angle(x));break;case"tan":r=Math.tan(angle(x));break;case"asin":r=unangle(Math.asin(x));break;case"acos":r=unangle(Math.acos(x));break;case"atan":r=unangle(Math.atan(x));break;case"sqrt":r=Math.sqrt(x);break;case"cbrt":r=Math.cbrt(x);break;case"ln":r=Math.log(x);break;case"log":r=Math.log10(x);break;case"abs":r=Math.abs(x);break;case"exp":r=Math.exp(x);break;case"floor":r=Math.floor(x);break;case"ceil":r=Math.ceil(x);break;case"round":r=Math.rint(x);break;case"sinh":r=Math.sinh(x);break;case"cosh":r=Math.cosh(x);break;case"tanh":r=Math.tanh(x);break;case"min":if(!pair)fail("min needs two values");r=Math.min(x,y);break;case"max":if(!pair)fail("max needs two values");r=Math.max(x,y);break;case"pow":if(!pair)fail("pow needs two values");r=Math.pow(x,y);break;default:fail("Unknown function: "+id);return 0;}return post(r);}
    double post(double v){ws();while(take('!')){if(v<0||v!=Math.floor(v)||v>170)fail("Factorial needs a whole number from 0 to 170");double r=1;for(int i=2;i<=v;i++)r*=i;v=r;}return v;}
    double angle(double x){return mode.equals("DEG")?Math.toRadians(x):mode.equals("GRAD")?x*Math.PI/200:x;}
    double unangle(double x){return mode.equals("DEG")?Math.toDegrees(x):mode.equals("GRAD")?x*200/Math.PI:x;}
    double number(){int start=p;while(p<s.length()&&(Character.isDigit(s.charAt(p))||s.charAt(p)=='.'))p++;if(p<s.length()&&(s.charAt(p)=='e'||s.charAt(p)=='E')){p++;if(p<s.length()&&(s.charAt(p)=='+'||s.charAt(p)=='-'))p++;while(p<s.length()&&Character.isDigit(s.charAt(p)))p++;}try{return Double.parseDouble(s.substring(start,p));}catch(Exception ex){fail("Invalid number");return 0;}}
    String identifier(){ws();int st=p;while(p<s.length()&&Character.isLetter(s.charAt(p)))p++;return s.substring(st,p).toLowerCase();}
    void ws(){while(p<s.length()&&Character.isWhitespace(s.charAt(p)))p++;}boolean take(char c){if(p<s.length()&&s.charAt(p)==c){p++;return true;}return false;}void fail(String m){throw new IllegalArgumentException(m);}
  }
}
