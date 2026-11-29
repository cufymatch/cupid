import { supabase } from './supabase';

export interface AppConfig {
  malePrice: number;
  femalePrice: number;
}

export async function fetchAppConfig(): Promise<AppConfig> {
  try {
    const { data } = await supabase
      .from('profiles')
      .select('prompts')
      .eq('full_name', 'Cupid Admin')
      .maybeSingle();
      
    if (data?.prompts) {
      const p = data.prompts.find((x: any) => x.question === '_metadata_app_config');
      if (p) {
        const parsed = JSON.parse(p.answer);
        return {
          malePrice: Number(parsed.malePrice ?? 99),
          femalePrice: 0 // Female registration is always 100% free for lifetime
        };
      }
    }
  } catch (err) {
    console.error('Error fetching app config:', err);
  }
  return { malePrice: 99, femalePrice: 0 };
}
