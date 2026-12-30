DO
$$
DECLARE
    post_award_template_id_var int;
    post_award_topic_id_var int;
BEGIN
    IF register_patch(
        '0218_AddPostAwardTemplate.sql',
        'zachary',
        'Add post award template, basis question and link to call and proposal',
        '2026-12-10'
    ) THEN

        INSERT INTO template_categories(template_category_id, name) VALUES(14, 'Post Award');

        INSERT INTO template_groups(template_group_id, category_id) VALUES('POST_AWARD_TEMPLATE', 14);

        INSERT INTO question_datatypes(question_datatype_id) VALUES('POST_AWARD_BASIS');

        INSERT INTO questions(
                    question_id,
                    data_type,
                    question,
                    default_config,
                    natural_key,
                    category_id
                )
            VALUES(
                    'post_award_basis'
                    , 'POST_AWARD_BASIS'
                    , 'Post award information'
                    , '{"required":false,"small_label":"","tooltip":"","readPermissions":[],"enablePreferredDates":true,"enableNonPreferredDates":true}'
                    , 'post_award_basis'
                    , 14
                );

        -- Which post award template a call uses. NULL means the call has no post award step.
        ALTER TABLE call ADD COLUMN post_award_template_id INTEGER REFERENCES templates(template_id);

        -- The post award answers for a proposal. Created when the user first opens the post award form.
        ALTER TABLE proposals ADD COLUMN post_award_questionary_id INTEGER REFERENCES questionaries(questionary_id);

        INSERT INTO templates(name, description, is_archived, group_id)
            VALUES('default post award template', 'default post award template', false, 'POST_AWARD_TEMPLATE')
            RETURNING template_id INTO post_award_template_id_var;

        INSERT INTO topics(topic_title, is_enabled, sort_order, template_id)
            VALUES('Post award', TRUE, 0, post_award_template_id_var)
            RETURNING topic_id INTO post_award_topic_id_var;

        INSERT INTO templates_has_questions(question_id, template_id, topic_id, sort_order, config)
            VALUES(
                'post_award_basis',
                post_award_template_id_var,
                post_award_topic_id_var,
                0,
                '{"required":false,"small_label":"","tooltip":"","readPermissions":[],"enablePreferredDates":true,"enableNonPreferredDates":true}'
            );
    END IF;
END;
$$
LANGUAGE plpgsql;
