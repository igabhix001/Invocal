-- Add ThinkRight configuration settings for centers, orientation timings, and transfer numbers

-- Insert center configurations
INSERT INTO public.app_settings (key, value) VALUES 
  ('thinkright_centers', '[
    {
      "id": "mumbai_andheri",
      "name": "ThinkRight Andheri",
      "city": "Mumbai",
      "address": "Shop 12, Andheri West, Mumbai 400053",
      "phone": "+912212345678",
      "email": "andheri@thinkright.in"
    },
    {
      "id": "mumbai_bandra",
      "name": "ThinkRight Bandra",
      "city": "Mumbai", 
      "address": "2nd Floor, Bandra West, Mumbai 400050",
      "phone": "+912212345679",
      "email": "bandra@thinkright.in"
    },
    {
      "id": "delhi_south",
      "name": "ThinkRight South Delhi",
      "city": "Delhi",
      "address": "Greater Kailash, New Delhi 110048",
      "phone": "+911112345678",
      "email": "delhi@thinkright.in"
    },
    {
      "id": "bangalore_koramangala",
      "name": "ThinkRight Koramangala",
      "city": "Bangalore",
      "address": "5th Block, Koramangala, Bangalore 560095",
      "phone": "+918012345678",
      "email": "bangalore@thinkright.in"
    }
  ]')
ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value;

-- Insert orientation timings (next 7 days with multiple slots)
INSERT INTO public.app_settings (key, value) VALUES 
  ('orientation_timings', '{
    "weekday_slots": [
      {"time": "10:00", "label": "10:00 AM"},
      {"time": "15:00", "label": "3:00 PM"},
      {"time": "17:00", "label": "5:00 PM"}
    ],
    "weekend_slots": [
      {"time": "10:00", "label": "10:00 AM"},
      {"time": "11:30", "label": "11:30 AM"},
      {"time": "14:00", "label": "2:00 PM"},
      {"time": "16:00", "label": "4:00 PM"}
    ],
    "duration_minutes": 90
  }')
ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value;

-- Insert human agent transfer numbers
INSERT INTO public.app_settings (key, value) VALUES 
  ('transfer_numbers', '{
    "primary": "+919876543210",
    "secondary": "+919876543211",
    "customer_support": "+919876543212"
  }')
ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value;

-- Insert default center (used when lead city doesn't match any center)
INSERT INTO public.app_settings (key, value) VALUES 
  ('default_center_id', 'mumbai_andheri')
ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value;
