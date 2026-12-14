-- Imagens da Comunidade: o bucket é público (cada imagem abre pelo link), mas a regra antiga deixava
-- qualquer conta LISTAR os arquivos de todos. O site não lista nada (o envio é feito pelo servidor,
-- depois da moderação, e a exibição usa o link público), então cada conta só vê a própria pasta.
DROP POLICY IF EXISTS "Authenticated list community images" ON storage.objects;
DROP POLICY IF EXISTS "Owners list own community images" ON storage.objects;
CREATE POLICY "Owners list own community images" ON storage.objects
  FOR SELECT TO authenticated
  USING (bucket_id = 'community-images' AND auth.uid()::text = (storage.foldername(name))[1]);
