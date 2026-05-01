const { createClient } = require('@supabase/supabase-js');

const supabase = createClient(
  process.env.SUPABASE_URL, 
  process.env.SUPABASE_ANON_KEY
);

exports.handler = async function(event, context) {
  // Nagłówki zapobiegające problemom z CORS (opcjonalnie, ale warto mieć)
  const headers = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
  };

  if (event.httpMethod === "OPTIONS") {
    return { statusCode: 200, headers, body: "OK" };
  }

  try {
    // POBIERANIE (GET)
    if (event.httpMethod === "GET") {
      // Wykonujemy oba zapytania jednocześnie - OSZCZĘDNOŚĆ CZASU I KREDYTÓW
      const [dosesResponse, settingsResponse] = await Promise.all([
        supabase.from("pill_calendar").select("*"),
        supabase.from("pills_settings").select("*").eq('id', 1).single()
      ]);

      if (dosesResponse.error) throw dosesResponse.error;

      return {
        statusCode: 200,
        headers,
        body: JSON.stringify({ 
          doses: dosesResponse.data || [], 
          settings: settingsResponse.data || { total: 117 } 
        })
      };
    }

    // ZAPISYWANIE (POST)
    if (event.httpMethod === "POST") {
      const body = JSON.parse(event.body);

      // Aktualizacja sumy tabletek
      if (body.total !== undefined) {
        await supabase.from("pills_settings").upsert({ id: 1, total: body.total });
        return { statusCode: 200, headers, body: "Settings updated" };
      }

      // Aktualizacja konkretnej dawki
      const { date, dose } = body;
      const { error } = await supabase
        .from("pill_calendar")
        .upsert({ date, dose }, { onConflict: ["date"] });

      if (error) throw error;
      return { statusCode: 200, headers, body: "Dose updated" };
    }

    // KASOWANIE (DELETE)
    if (event.httpMethod === "DELETE") {
      const { error } = await supabase.from("pill_calendar").delete().neq("dose", -1); 
      if (error) throw error;
      return { statusCode: 200, headers, body: "Calendar cleared" };
    }

    return { statusCode: 400, headers, body: "Method not allowed" };

  } catch (e) {
    console.error("Błąd funkcji:", e.message);
    return { 
      statusCode: 500, 
      headers, 
      body: JSON.stringify({ error: e.message }) 
    };
  }
};